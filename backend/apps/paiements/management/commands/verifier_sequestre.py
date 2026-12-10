"""Contrôle de l'invariant financier du séquestre, exécutable en production.

    python manage.py verifier_sequestre

Lecture seule : la commande ne modifie rien. Elle sort en erreur (code 1)
si une anomalie est trouvée, ce qui permet de la brancher sur une alerte.

Règle vérifiée pour chaque commande dont toutes les opérations sont finies :
    encaissé = remboursé + commission ALIMMA + reversé au vendeur
"""
from django.core.management.base import BaseCommand, CommandError
from django.db.models import Exists, OuterRef

from apps.commandes.models import Commande, Paiement
from apps.paiements.models import MouvementSequestre
from apps.paiements.sequestre import MESSAGE_INCERTAIN, _somme, soldes

Type = MouvementSequestre.Type
Statut = MouvementSequestre.Statut


class Command(BaseCommand):
    """Vérifie que chaque franc encaissé a été rendu, gardé ou reversé."""

    help = "Vérifie l'invariant financier du séquestre (lecture seule)."

    def handle(self, *args, **options):
        anomalies = []
        en_cours = []

        commandes = Commande.objects.filter(
            Exists(MouvementSequestre.objects.filter(commande_id=OuterRef("pk")))
        ).only("id", "statut")
        for commande in commandes.iterator():
            anomalies.extend(self._verifier_commande(commande, en_cours))

        # Un paiement Mobile Money confirmé doit toujours avoir son blocage.
        sans_blocage = Paiement.objects.filter(
            statut__in=(Paiement.Statut.PAYE, Paiement.Statut.REMBOURSE),
            methode=Commande.ModePaiement.MOBILE_MONEY,
        ).exclude(
            Exists(
                MouvementSequestre.objects.filter(
                    commande_id=OuterRef("commande_id"), type=Type.BLOCAGE
                )
            )
        )
        for paiement in sans_blocage:
            anomalies.append(
                f"commande {paiement.commande_id} : payée sans blocage au séquestre"
            )

        incertains = MouvementSequestre.objects.filter(
            statut=Statut.EN_ATTENTE, erreur__startswith=MESSAGE_INCERTAIN[:30]
        )
        for mouvement in incertains:
            en_cours.append(
                f"{mouvement.reference} ({mouvement.get_type_display()}, "
                f"{mouvement.montant} FCFA) à vérifier chez la passerelle"
            )

        totaux = {t: 0 for t in Type.values}
        for mouvement in MouvementSequestre.objects.exclude(statut=Statut.ECHOUE).values(
            "type", "montant"
        ):
            totaux[mouvement["type"]] += mouvement["montant"]
        self.stdout.write(
            "Totaux (FCFA) : "
            + ", ".join(f"{Type(t).label.lower()} {totaux[t]}" for t in Type.values)
        )
        for ligne in en_cours:
            self.stdout.write(f"En cours : {ligne}")

        if anomalies:
            for ligne in anomalies:
                self.stderr.write(f"ANOMALIE : {ligne}")
            raise CommandError(f"{len(anomalies)} anomalie(s) dans le séquestre.")
        self.stdout.write(self.style.SUCCESS("Séquestre cohérent."))

    def _verifier_commande(self, commande, en_cours):
        """Retourne les anomalies d'une commande ; note ce qui est encore en cours."""
        anomalies = []
        s = soldes(commande.id)
        if s["bloque_restant"] < 0:
            anomalies.append(f"commande {commande.id} : plus d'argent rendu ou libéré que reçu")
        if s["a_reverser"] < 0:
            anomalies.append(f"commande {commande.id} : plus d'argent reversé que libéré")
        if s["libere"] and commande.statut != Commande.Statut.TERMINEE:
            anomalies.append(
                f"commande {commande.id} : argent libéré alors que la commande est "
                f"« {commande.statut} »"
            )

        if MouvementSequestre.objects.filter(
            commande_id=commande.id, statut=Statut.EN_ATTENTE
        ).exists():
            en_cours.append(f"commande {commande.id} : opération en attente")
            return anomalies

        rembourse = _somme(commande.id, Type.REMBOURSEMENT, (Statut.EFFECTUE,))
        reverse = _somme(commande.id, Type.REVERSEMENT, (Statut.EFFECTUE,))
        if commande.statut == Commande.Statut.TERMINEE and s["a_reverser"] > 0:
            # Libéré mais pas encore reversé (compte manquant, échecs) : ce
            # n'est pas une erreur de calcul, mais l'argent attend.
            en_cours.append(f"commande {commande.id} : {s['a_reverser']} FCFA à reverser")
            return anomalies
        if commande.statut in (Commande.Statut.ANNULEE, Commande.Statut.REMBOURSEE):
            if s["bloque_restant"] > 0:
                en_cours.append(
                    f"commande {commande.id} : {s['bloque_restant']} FCFA à rembourser"
                )
                return anomalies
        if commande.statut in (
            Commande.Statut.TERMINEE,
            Commande.Statut.ANNULEE,
            Commande.Statut.REMBOURSEE,
        ) and s["bloque"] != rembourse + s["commission"] + reverse:
            anomalies.append(
                f"commande {commande.id} : encaissé {s['bloque']} ≠ remboursé {rembourse} "
                f"+ commission {s['commission']} + reversé {reverse}"
            )
        return anomalies
