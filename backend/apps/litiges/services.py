"""Règles métier des litiges : ouvrir, répondre, trancher.

Parcours :
1. l'acheteur ouvre un litige sur une commande « livree », au plus tard
   ``SEQUESTRE_DELAI_CONFIRMATION_HEURES`` (72 h) après la livraison. Passé ce
   délai, la commande est terminée automatiquement et l'argent libéré ;
2. le vendeur répond une seule fois, sous ``LITIGE_DELAI_REPONSE_HEURES`` (48 h) ;
3. un modérateur (ou un administrateur) tranche :
   - « vendeur »  → commande terminée, argent libéré pour le vendeur ;
   - « acheteur » → commande remboursée, tout l'argent rendu à l'acheteur ;
   - « partiel »  → une partie rendue à l'acheteur, le reste au vendeur.

Pendant tout le litige, la commande est au statut « litige » : le séquestre
ne libère rien. Seul ce module peut faire entrer ou sortir une commande de ce
statut (``transitionner(..., via_litige=True)``).
"""
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.commandes.etats import transitionner
from apps.commandes.models import Commande, HistoriqueStatutCommande
from apps.notifications.services import notifier
from apps.paiements import sequestre
from config.media import enregistrer_image

from .models import Litige, PieceLitige


class LitigeExistant(APIException):
    """Une commande n'a qu'un seul litige."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "DISPUTE_EXISTS"
    default_detail = "Un litige existe déjà pour cette commande."


class OuvertureImpossible(APIException):
    """Commande pas (ou plus) éligible à un litige."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "DISPUTE_NOT_ALLOWED"
    default_detail = "Un litige ne peut pas être ouvert sur cette commande."


class ReponseImpossible(APIException):
    """Le vendeur a déjà répondu, ou le délai de réponse est passé."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "DISPUTE_RESPONSE_CLOSED"
    default_detail = "La réponse à ce litige n'est plus possible."


class LitigeClos(APIException):
    """Le litige est déjà tranché."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "DISPUTE_CLOSED"
    default_detail = "Ce litige est déjà tranché."


def date_livraison(commande):
    """Date réelle de livraison, lue dans l'historique des statuts."""
    return (
        HistoriqueStatutCommande.objects.filter(
            commande_id=commande.id, nouveau_statut=Commande.Statut.LIVREE
        )
        .order_by("-created_at")
        .values_list("created_at", flat=True)
        .first()
    )


def _ajouter_pieces(litige, auteur, photos):
    """Enregistre les photos (WebP, nom aléatoire, métadonnées GPS retirées)."""
    deja = litige.pieces.filter(auteur=auteur).count()
    if deja + len(photos) > settings.LITIGE_MAX_PIECES:
        raise ValidationError(
            {"photos": [f"{settings.LITIGE_MAX_PIECES} photos au maximum par personne."]}
        )
    for photo in photos:
        PieceLitige.objects.create(
            litige=litige,
            auteur=auteur,
            url=enregistrer_image(photo, f"litiges/{litige.id}"),
        )


def _moderateurs():
    """Comptes actifs chargés d'arbitrer les litiges."""
    return Utilisateur.objects.filter(
        role__in=(Utilisateur.Role.MODERATEUR, Utilisateur.Role.ADMINISTRATEUR),
        est_actif=True,
    )


def ouvrir_litige(*, commande, acheteur, motif, description, photos=()):
    """L'acheteur conteste une livraison : la commande passe « litige »."""
    with transaction.atomic():
        # Verrou sur la commande : la fin automatique à 72 h (tâche planifiée)
        # et l'ouverture du litige ne peuvent pas se croiser.
        commande = Commande.objects.select_for_update().get(pk=commande.pk)
        if commande.acheteur_id != acheteur.id:
            raise PermissionDenied("Seul l'acheteur peut ouvrir un litige.")
        if Litige.objects.filter(commande_id=commande.id).exists():
            raise LitigeExistant()
        if commande.statut != Commande.Statut.LIVREE:
            raise OuvertureImpossible("Un litige s'ouvre seulement sur une commande livrée.")
        livree_at = date_livraison(commande)
        delai = timedelta(hours=settings.SEQUESTRE_DELAI_CONFIRMATION_HEURES)
        maintenant = timezone.now()
        if livree_at is None or maintenant > livree_at + delai:
            raise OuvertureImpossible(
                "Le délai pour ouvrir un litige après la livraison est dépassé."
            )

        litige = Litige.objects.create(
            commande=commande,
            ouvert_par=acheteur,
            motif=motif,
            description=description,
            date_limite_reponse=maintenant
            + timedelta(hours=settings.LITIGE_DELAI_REPONSE_HEURES),
        )
        _ajouter_pieces(litige, acheteur, photos)
        transitionner(
            commande,
            Commande.Statut.LITIGE,
            acheteur,
            f"Litige ouvert : {Litige.Motif(motif).label}.",
            via_litige=True,
            notifier_parties=False,
        )

        contexte = {"commande_id": commande.id}
        notifier(commande.vendeur, "litige_ouvert", contexte, canaux=("sms", "email"))
        for moderateur in _moderateurs():
            notifier(moderateur, "litige_a_examiner", contexte, canaux=("email",))
    return litige


def repondre(*, litige, vendeur, texte, photos=()):
    """Réponse unique du vendeur ; le dossier passe alors « en examen »."""
    with transaction.atomic():
        litige = Litige.objects.select_for_update().select_related("commande").get(pk=litige.pk)
        if litige.commande.vendeur_id != vendeur.id:
            raise PermissionDenied("Seul le vendeur peut répondre à ce litige.")
        if not litige.est_ouvert:
            raise LitigeClos()
        if litige.reponse_vendeur:
            raise ReponseImpossible("Vous avez déjà répondu à ce litige.")
        if timezone.now() > litige.date_limite_reponse:
            raise ReponseImpossible("Le délai de réponse à ce litige est dépassé.")

        litige.reponse_vendeur = texte
        litige.reponse_at = timezone.now()
        litige.statut = Litige.Statut.EN_EXAMEN
        litige.save(update_fields=["reponse_vendeur", "reponse_at", "statut", "updated_at"])
        _ajouter_pieces(litige, vendeur, photos)
        notifier(
            litige.commande.acheteur,
            "litige_reponse",
            {"commande_id": litige.commande_id},
            canaux=("sms",),
        )
    return litige


def trancher(*, litige, moderateur, issue, motif, montant_rembourse=None):
    """Décision de la modération, appliquée à la commande et au séquestre.

    Tout se fait dans une seule transaction : décision, mouvement d'argent,
    statut de la commande et trace dans le journal de modération.
    """
    with transaction.atomic():
        litige = Litige.objects.select_for_update().get(pk=litige.pk)
        commande = Commande.objects.select_for_update().get(pk=litige.commande_id)
        if not litige.est_ouvert:
            raise LitigeClos()
        if moderateur.id in (commande.acheteur_id, commande.vendeur_id):
            # Un modérateur qui vend sur ALIMMA ne juge jamais ses propres ventes.
            raise PermissionDenied(
                "Vous êtes partie à ce litige : un autre modérateur doit trancher."
            )

        argent_bloque = sequestre.soldes(commande.id)["bloque_restant"]
        if issue == "vendeur":
            montant = 0
            statut_litige = Litige.Statut.RESOLU_VENDEUR
            cible = Commande.Statut.TERMINEE
        elif issue == "acheteur":
            # Tout l'argent encore bloqué est rendu (0 en paiement à la
            # livraison : ALIMMA n'a rien encaissé).
            montant = argent_bloque
            statut_litige = Litige.Statut.RESOLU_ACHETEUR
            cible = Commande.Statut.REMBOURSEE
        else:
            if argent_bloque == 0:
                raise ValidationError(
                    {"issue": ["Aucun paiement en séquestre : remboursement partiel impossible."]}
                )
            if montant_rembourse >= argent_bloque:
                raise ValidationError(
                    {
                        "montant_rembourse": [
                            f"Doit être inférieur au montant payé ({argent_bloque} FCFA). "
                            "Pour tout rembourser, tranchez pour l'acheteur."
                        ]
                    }
                )
            montant = montant_rembourse
            statut_litige = Litige.Statut.RESOLU_PARTIEL
            cible = Commande.Statut.TERMINEE
            # Le remboursement partiel AVANT la fin de commande : la libération
            # qui suit ne verse au vendeur que ce qui reste bloqué.
            sequestre.rembourser_partiellement(
                commande, montant, f"Litige n°{litige.id} : remboursement partiel."
            )

        transitionner(
            commande,
            cible,
            moderateur,
            f"Litige tranché ({issue}) : {motif}",
            via_litige=True,
            notifier_parties=False,
        )
        litige.statut = statut_litige
        litige.moderateur = moderateur
        litige.decision_motif = motif
        litige.montant_rembourse = montant
        litige.resolu_at = timezone.now()
        litige.save(
            update_fields=[
                "statut", "moderateur", "decision_motif", "montant_rembourse",
                "resolu_at", "updated_at",
            ]
        )
        JournalModeration.objects.create(
            moderateur=moderateur,
            action=f"litige_tranche_{issue}",
            cible_type="litige",
            cible_id=litige.id,
            details=f"{motif} (remboursé : {montant} FCFA)",
        )
        contexte = {"commande_id": commande.id, "montant": montant}
        for partie in (commande.acheteur, commande.vendeur):
            notifier(partie, f"litige_tranche_{issue}", contexte, canaux=("sms", "email"))
    return litige
