"""Machine d'états transactionnelle des commandes d'achat direct."""
import secrets

from django.db import transaction
from rest_framework.exceptions import APIException

from apps.catalogue.models import Annonce
from apps.notifications.services import notifier
from apps.paiements import sequestre

from .models import Commande, HistoriqueStatutCommande


class TransitionInvalide(APIException):
    """Signale une transition absente du cycle métier sans exposer de détail interne."""

    status_code = 409
    default_code = "INVALID_TRANSITION"
    default_detail = "Cette transition de commande n'est pas autorisée."


# Les rôles décrivent le participant à la commande, pas seulement son enum
# utilisateur. ``systeme`` est exclusivement réservé aux tâches internes.
TRANSITIONS_AUTORISEES = {
    Commande.Statut.ATTENTE_PAIEMENT: {
        Commande.Statut.ATTENTE_VENDEUR: {"systeme"},
        Commande.Statut.ANNULEE: {"systeme"},
    },
    Commande.Statut.ATTENTE_VENDEUR: {
        Commande.Statut.ACCEPTEE: {"vendeur"},
        Commande.Statut.ANNULEE: {"vendeur", "acheteur", "systeme"},
    },
    Commande.Statut.ACCEPTEE: {
        Commande.Statut.EXPEDIEE: {"vendeur"},
        Commande.Statut.LIVREE: {"vendeur", "livreur"},
        Commande.Statut.ANNULEE: {"acheteur"},
    },
    Commande.Statut.EXPEDIEE: {
        Commande.Statut.LIVREE: {"vendeur", "livreur"},
        Commande.Statut.ECHEC_LIVRAISON: {"vendeur", "livreur"},
    },
    Commande.Statut.ECHEC_LIVRAISON: {
        Commande.Statut.ANNULEE: {"systeme", "moderateur"},
    },
    Commande.Statut.LIVREE: {
        Commande.Statut.TERMINEE: {"acheteur", "systeme"},
        Commande.Statut.LITIGE: {"acheteur"},
    },
    Commande.Statut.LITIGE: {
        Commande.Statut.TERMINEE: {"moderateur"},
        Commande.Statut.REMBOURSEE: {"moderateur"},
    },
}


STATUTS_CLOS = {
    Commande.Statut.TERMINEE,
    Commande.Statut.ANNULEE,
    Commande.Statut.REMBOURSEE,
}


def _role_transition(commande, acteur):
    """Identifie le rôle métier de l'acteur pour une commande verrouillée."""
    if acteur is None:
        return "systeme"
    if acteur.id == commande.acheteur_id:
        return "acheteur"
    if acteur.id == commande.vendeur_id:
        return "vendeur"
    if getattr(acteur, "role", None) in {"moderateur", "administrateur"}:
        return "moderateur"
    if (
        getattr(acteur, "role", None) == "livreur"
        and hasattr(commande, "livraison")
        and commande.livraison.livreur_id == acteur.id
    ):
        return "livreur"
    return None


def transitionner(
    commande, cible, acteur, motif=None, *, via_litige=False, notifier_parties=True
):
    """Applique une transition autorisée, journalisée et protégée par verrou SQL.

    Entrer en litige ou en sortir n'est possible que par l'app ``litiges``
    (``via_litige=True``) : ainsi chaque litige a son dossier, et l'argent
    bloqué n'est jamais libéré ni rendu sans décision enregistrée. Sans cette
    règle, « confirmer-reception » appelé par un modérateur aurait suffi à
    libérer l'argent d'une commande en litige.

    ``notifier_parties=False`` : l'appelant envoie lui-même un message plus
    précis (ex. décision de litige), pour ne pas envoyer deux SMS.
    """
    with transaction.atomic():
        commande = (
            Commande.objects.select_for_update()
            # ``livraison`` est une relation inverse nullable : la joindre
            # créerait un LEFT OUTER JOIN que PostgreSQL refuse de verrouiller.
            # L'accès éventuel à la livraison est donc résolu séparément.
            .select_related("annonce")
            .get(pk=commande.pk)
        )
        autorises = TRANSITIONS_AUTORISEES.get(commande.statut, {}).get(cible, set())
        role = _role_transition(commande, acteur)
        if role not in autorises:
            raise TransitionInvalide()
        touche_litige = Commande.Statut.LITIGE in (commande.statut, cible)
        if touche_litige and not via_litige:
            raise TransitionInvalide()

        ancien_statut = commande.statut
        commande.statut = cible
        champs = ["statut", "updated_at"]
        if cible == Commande.Statut.ACCEPTEE:
            # Le code de remise naît avec l'acceptation : la remise peut
            # avoir lieu dès maintenant (main propre).
            commande.code_remise = f"{secrets.randbelow(10_000):04d}"
            champs.append("code_remise")
        elif cible == Commande.Statut.LIVREE:
            commande.code_remise = None
            champs.append("code_remise")
        commande.save(update_fields=champs)
        HistoriqueStatutCommande.objects.create(
            commande=commande,
            ancien_statut=ancien_statut,
            nouveau_statut=cible,
            acteur=acteur,
            motif=motif or None,
        )

        # La création de commande a engagé un exemplaire. Une annulation ou un
        # remboursement le rend au stock et remet en vente une annonce réservée.
        # L'annonce n'est vendue que lorsque plus aucun exemplaire ne reste et
        # qu'aucune autre commande n'est en cours.
        annonce = commande.annonce
        if cible in {Commande.Statut.ANNULEE, Commande.Statut.REMBOURSEE}:
            annonce.quantite_disponible += 1
            if annonce.statut == Annonce.Statut.RESERVEE:
                annonce.statut = Annonce.Statut.ACTIVE
            annonce.save(update_fields=["quantite_disponible", "statut", "updated_at"])
        elif cible == Commande.Statut.TERMINEE and annonce.quantite_disponible == 0:
            commandes_en_cours = (
                Commande.objects.filter(annonce_id=annonce.id)
                .exclude(pk=commande.pk)
                .exclude(statut__in=STATUTS_CLOS)
                .exists()
            )
            if not commandes_en_cours:
                annonce.statut = Annonce.Statut.VENDUE
                annonce.save(update_fields=["statut", "updated_at"])

        # Séquestre : « terminee » libère l'argent pour le vendeur, « annulee »
        # et « remboursee » le rendent à l'acheteur. Même transaction que le
        # changement de statut : l'un ne peut pas exister sans l'autre.
        sequestre.reagir_transition(commande, cible)

        contexte = {"commande_id": commande.id, "statut": cible}
        for utilisateur in (commande.acheteur, commande.vendeur) if notifier_parties else ():
            if acteur is None or utilisateur.id != acteur.id:
                notifier(utilisateur, "commande_statut", contexte, canaux=("sms", "email"))
    return commande
