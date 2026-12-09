"""Règles des signalements : création par un utilisateur, traitement par la modération.

Actions possibles du modérateur :
- « masquer »    : annonce retirée du catalogue (statut « rejetee ») ou avis
  masqué (la note du vendeur est recalculée) ;
- « suspendre »  : compte suspendu (le compte signalé, le vendeur de l'annonce
  ou l'auteur de l'avis) et sessions coupées ;
- « classer »    : signalement sans suite.

Une décision clôt aussi les autres signalements ouverts sur la même cible.
"""
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.avis.models import Avis
from apps.avis.services import masquer_avis
from apps.catalogue.models import Annonce
from apps.catalogue.views import invalider_cache_annonces_publiques

from .models import Signalement
from .services import NotificationService

ROLES_GESTION = {"moderateur", "administrateur"}
# Annonce masquable : pas de commande en cours ni terminée dessus.
STATUTS_ANNONCE_MASQUABLES = (
    Annonce.Statut.ACTIVE,
    Annonce.Statut.EN_PAUSE,
    Annonce.Statut.EN_ATTENTE_MODERATION,
)


class SignalementExistant(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "REPORT_EXISTS"
    default_detail = "Vous avez déjà un signalement ouvert sur cet élément."


class SignalementClos(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "REPORT_CLOSED"
    default_detail = "Ce signalement est déjà traité."


class ActionImpossible(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "CONFLICT"
    default_detail = "Cette action n'est pas possible sur cet élément."


def _cible(type_, cible_id):
    """Objet visé, ou None s'il n'existe pas."""
    modele = {
        Signalement.Type.ANNONCE: Annonce,
        Signalement.Type.UTILISATEUR: Utilisateur,
        Signalement.Type.AVIS: Avis,
    }[type_]
    return modele.objects.filter(pk=cible_id).first()


def _proprietaire_id(type_, cible):
    """Compte responsable de la cible (celui qu'on suspendrait)."""
    if type_ == Signalement.Type.ANNONCE:
        return cible.vendeur_id
    if type_ == Signalement.Type.AVIS:
        return cible.auteur_id
    return cible.id


def signaler(*, auteur, type_, cible_id, motif, description=None):
    """Un utilisateur signale une annonce, un compte ou un avis."""
    cible = _cible(type_, cible_id)
    if cible is None:
        raise ValidationError({"cible_id": ["Élément introuvable."]})
    if type_ == Signalement.Type.ANNONCE and cible.statut != Annonce.Statut.ACTIVE \
            and cible.vendeur_id != auteur.id:
        # Seules les annonces publiques sont signalables par le public.
        raise ValidationError({"cible_id": ["Élément introuvable."]})
    if type_ == Signalement.Type.AVIS and cible.masque:
        raise ValidationError({"cible_id": ["Élément introuvable."]})
    if type_ == Signalement.Type.UTILISATEUR and not Annonce.objects.filter(
        vendeur_id=cible.id
    ).exists():
        # Comme pour le profil public : un compte sans annonce reste
        # indétectable, on ne confirme pas son existence.
        raise ValidationError({"cible_id": ["Élément introuvable."]})
    if _proprietaire_id(type_, cible) == auteur.id:
        raise ValidationError({"cible_id": ["Vous ne pouvez pas vous signaler vous-même."]})
    try:
        with transaction.atomic():
            return Signalement.objects.create(
                type=type_,
                cible_id=cible_id,
                signale_par=auteur,
                motif=motif,
                description=description or None,
            )
    except IntegrityError as exc:
        raise SignalementExistant() from exc


def _masquer(type_, cible, motif):
    if type_ == Signalement.Type.ANNONCE:
        annonce = Annonce.objects.select_for_update().get(pk=cible.pk)
        if annonce.statut not in STATUTS_ANNONCE_MASQUABLES:
            raise ActionImpossible(
                "Une commande existe sur cette annonce : traitez d'abord la commande."
            )
        annonce.statut = Annonce.Statut.REJETEE
        annonce.save(update_fields=["statut", "updated_at"])
        transaction.on_commit(invalider_cache_annonces_publiques)
        transaction.on_commit(lambda: NotificationService.notifier_decision_annonce(
            vendeur=annonce.vendeur, annonce=annonce, decision="rejeter", motif=motif
        ))
        return "annonce_masquee"
    if type_ == Signalement.Type.AVIS:
        masquer_avis(Avis.objects.select_for_update().get(pk=cible.pk))
        return "avis_masque"
    raise ValidationError({"action": ["« masquer » s'applique à une annonce ou un avis."]})


def _suspendre(type_, cible, moderateur):
    from apps.administration.views import invalider_refresh_tokens

    compte = Utilisateur.objects.select_for_update().get(pk=_proprietaire_id(type_, cible))
    if compte.role in ROLES_GESTION:
        # Un compte de gestion ne se suspend que par un administrateur, dans
        # l'administration des utilisateurs.
        raise PermissionDenied("Ce compte ne peut pas être suspendu depuis un signalement.")
    if compte.id == moderateur.id:
        raise PermissionDenied("Vous ne pouvez pas vous suspendre vous-même.")
    compte.est_actif = False
    compte.save(update_fields=["est_actif", "updated_at"])
    invalider_refresh_tokens(compte)
    return "utilisateur_suspendu"


def traiter(*, signalement, moderateur, action, motif):
    """Décision de la modération sur un signalement."""
    with transaction.atomic():
        signalement = Signalement.objects.select_for_update().get(pk=signalement.pk)
        if signalement.statut not in Signalement.STATUTS_OUVERTS:
            raise SignalementClos()
        cible = _cible(signalement.type, signalement.cible_id)
        if cible is None and action != "classer":
            raise NotFound("L'élément signalé n'existe plus.")

        if action == "classer":
            statut, trace = Signalement.Statut.REJETE, "signalement_classe"
        elif action == "masquer":
            statut, trace = Signalement.Statut.TRAITE, _masquer(signalement.type, cible, motif)
        else:
            statut, trace = Signalement.Statut.TRAITE, _suspendre(
                signalement.type, cible, moderateur
            )

        # La décision vaut pour tous les signalements ouverts sur cette cible.
        Signalement.objects.filter(
            type=signalement.type,
            cible_id=signalement.cible_id,
            statut__in=Signalement.STATUTS_OUVERTS,
        ).update(statut=statut, traite_par=moderateur, traite_at=timezone.now())
        JournalModeration.objects.create(
            moderateur=moderateur,
            action=trace,
            cible_type=signalement.type,
            cible_id=signalement.cible_id,
            details=f"Signalement n°{signalement.id} : {motif}",
        )
        signalement.refresh_from_db()
    return signalement
