"""Tâches RQ idempotentes responsables de l'envoi effectif."""
import logging

from django.core.cache import cache
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from .models import Notification
from .providers import fournisseur_sms
from .templates import rendre_gabarit

logger = logging.getLogger(__name__)
MAX_TENTATIVES = 3
# Clé du contexte qui liste les champs secrets gardés hors base (ex. ["code"]).
CHAMPS_SECRETS = "champs_secrets"


def cle_secret(notification_id):
    """Clé Redis du contexte secret d'une notification."""
    return f"notification:secret:{notification_id}"


def _contexte_complet(notification):
    """Recompose le contexte : partie publique (base) + partie secrète (Redis).

    Retourne None si un secret attendu n'est plus dans Redis (expiré) : le
    message serait faux ou inutile, il ne faut pas l'envoyer.
    """
    contexte = dict(notification.contexte)
    champs = contexte.pop(CHAMPS_SECRETS, [])
    if not champs:
        return contexte
    secret = cache.get(cle_secret(notification.id)) or {}
    if any(champ not in secret for champ in champs):
        return None
    contexte.update(secret)
    return contexte


def envoyer_notification(notification_id):
    """Envoie une notification en attente, sans renvoyer une notification déjà réussie."""
    with transaction.atomic():
        notification = (
            Notification.objects.select_for_update()
            .select_related("destinataire")
            .get(pk=notification_id)
        )
        if notification.statut == Notification.Statut.ENVOYEE:
            return
        if notification.tentatives >= MAX_TENTATIVES:
            notification.statut = Notification.Statut.ECHEC
            notification.save(update_fields=["statut"])
            return
        notification.tentatives += 1
        notification.save(update_fields=["tentatives"])

    contexte = _contexte_complet(notification)
    if contexte is None:
        # Code expiré avant l'envoi : inutile (et trompeur) de l'envoyer.
        Notification.objects.filter(pk=notification_id).update(
            statut=Notification.Statut.ECHEC,
            erreur="Contenu secret expiré avant l'envoi.",
        )
        return

    try:
        langue = notification.destinataire.langue
        message = rendre_gabarit(notification.gabarit, contexte, langue)
        if notification.canal == Notification.Canal.SMS:
            fournisseur = fournisseur_sms()
            fournisseur.envoyer(notification.destinataire.telephone, message)
            fournisseur_nom = fournisseur.nom
            cout = 0 if fournisseur_nom == "console" else notification.cout_fcfa
        else:
            if notification.destinataire.email:
                send_mail("ALIMMA", message, None, [notification.destinataire.email])
            fournisseur_nom = "django-email"
            cout = 0
    except Exception as exc:  # Le détail fournisseur reste uniquement en base.
        with transaction.atomic():
            notification = Notification.objects.select_for_update().get(pk=notification_id)
            notification.erreur = str(exc)[:500]
            notification.statut = (
                Notification.Statut.ECHEC
                if notification.tentatives >= MAX_TENTATIVES
                else Notification.Statut.EN_ATTENTE
            )
            notification.save(update_fields=["erreur", "statut"])
        # Le log ne contient ni numéro, ni message, ni clé d'API.
        logger.warning("Échec d'envoi de notification", extra={"notification_id": notification_id})
        if notification.statut == Notification.Statut.EN_ATTENTE:
            raise
        cache.delete(cle_secret(notification_id))
        return

    # Envoyé : le secret n'a plus de raison d'exister.
    cache.delete(cle_secret(notification_id))

    with transaction.atomic():
        notification = Notification.objects.select_for_update().get(pk=notification_id)
        notification.statut = Notification.Statut.ENVOYEE
        notification.fournisseur = fournisseur_nom
        notification.cout_fcfa = cout
        notification.erreur = None
        notification.envoyee_at = timezone.now()
        notification.save(
            update_fields=["statut", "fournisseur", "cout_fcfa", "erreur", "envoyee_at"]
        )
