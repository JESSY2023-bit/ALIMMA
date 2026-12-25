"""Règles des avis : qui peut noter, et recalcul de la note du vendeur."""
from decimal import ROUND_HALF_UP, Decimal

from django.db import IntegrityError, transaction
from django.db.models import Avg, Count
from rest_framework import status
from rest_framework.exceptions import APIException, PermissionDenied

from apps.accounts.models import Utilisateur
from apps.commandes.models import Commande

from .models import Avis


class AvisExistant(APIException):
    """Un acheteur ne note qu'une fois par commande."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "REVIEW_EXISTS"
    default_detail = "Vous avez déjà laissé un avis pour cette commande."


class AvisImpossible(APIException):
    """La commande n'est pas terminée : pas encore d'avis possible."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "REVIEW_NOT_ALLOWED"
    default_detail = "Un avis se laisse seulement sur une commande terminée."


def recalculer_note(vendeur_id):
    """Met à jour note_moyenne et nb_avis à partir des avis visibles.

    Le compte du vendeur est verrouillé : deux avis simultanés ne peuvent pas
    écrire chacun une moyenne calculée sans l'autre.
    """
    vendeur = Utilisateur.objects.select_for_update().get(pk=vendeur_id)
    agregat = Avis.objects.filter(vendeur_id=vendeur_id, masque=False).aggregate(
        moyenne=Avg("note"), nombre=Count("id")
    )
    moyenne = agregat["moyenne"] or 0
    vendeur.note_moyenne = Decimal(str(moyenne)).quantize(
        Decimal("0.1"), rounding=ROUND_HALF_UP
    )
    vendeur.nb_avis = agregat["nombre"]
    vendeur.save(update_fields=["note_moyenne", "nb_avis", "updated_at"])
    return vendeur


def laisser_avis(*, commande, acheteur, note, commentaire=None):
    """L'acheteur note le vendeur d'une commande terminée (une seule fois)."""
    if commande.acheteur_id != acheteur.id:
        raise PermissionDenied("Seul l'acheteur de la commande peut laisser un avis.")
    if commande.statut != Commande.Statut.TERMINEE:
        raise AvisImpossible()
    try:
        with transaction.atomic():
            avis = Avis.objects.create(
                commande=commande,
                auteur=acheteur,
                vendeur_id=commande.vendeur_id,
                note=note,
                commentaire=commentaire or None,
            )
            recalculer_note(commande.vendeur_id)
    except IntegrityError as exc:
        # La contrainte unique tranche entre deux envois simultanés.
        raise AvisExistant() from exc
    return avis


def masquer_avis(avis):
    """Masque un avis (décision de modération) et recalcule la note."""
    avis.masque = True
    avis.save(update_fields=["masque"])
    recalculer_note(avis.vendeur_id)
