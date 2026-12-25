"""Point d'entrée métier unique pour les notifications asynchrones."""
import django_rq
from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from rq import Retry

from .models import Notification
from .tasks import CHAMPS_SECRETS, MAX_TENTATIVES, cle_secret, envoyer_notification

# Durée de vie par défaut d'un contexte secret : au-delà, le message n'a plus
# de sens (code expiré) et n'est pas envoyé.
DUREE_SECRET_SECONDES = 15 * 60


def notifier(
    utilisateur,
    gabarit,
    contexte,
    canaux=(Notification.Canal.SMS,),
    *,
    contexte_secret=None,
    duree_secret=DUREE_SECRET_SECONDES,
):
    """Crée les notifications puis les place après commit dans la file RQ.

    La tâche vérifie son statut et son nombre de tentatives : une relance RQ
    ou un doublon d'exécution ne peut donc pas renvoyer une notification déjà
    marquée envoyée.

    ``contexte_secret`` (ex. un code OTP) n'est JAMAIS écrit en base : il
    reste dans Redis, le temps de l'envoi, puis il est effacé. La table
    ``notifications`` ne garde que le nom des champs secrets, pour l'audit.
    """
    notifications = []
    for canal in canaux:
        if canal == Notification.Canal.EMAIL and not utilisateur.email:
            continue
        contexte_public = dict(contexte)
        if contexte_secret:
            contexte_public[CHAMPS_SECRETS] = sorted(contexte_secret)
        notification = Notification.objects.create(
            destinataire=utilisateur,
            canal=canal,
            gabarit=gabarit,
            contexte=contexte_public,
            cout_fcfa=settings.SMS_COST_FCFA if canal == Notification.Canal.SMS else 0,
        )
        if contexte_secret:
            cache.set(cle_secret(notification.id), dict(contexte_secret), timeout=duree_secret)
        notifications.append(notification)

        def mettre_en_file(notification_id=notification.id):
            """Enfile avec les trois essais demandés sans fermer sur un objet ORM."""
            django_rq.get_queue("default", is_async=settings.RQ_ASYNC).enqueue(
                envoyer_notification,
                notification_id,
                retry=Retry(max=MAX_TENTATIVES - 1, interval=[60, 300]),
            )

        transaction.on_commit(mettre_en_file)
    return notifications
