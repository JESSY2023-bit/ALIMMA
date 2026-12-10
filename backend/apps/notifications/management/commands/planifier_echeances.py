"""Enregistre les travaux récurrents indispensables au worker RQ."""
from django.core.management.base import BaseCommand
from django_rq import get_scheduler

from apps.notifications.jobs import suivre_sequestre, traiter_echeances_commandes


class Command(BaseCommand):
    """Crée ou actualise le traitement des échéances toutes les cinq minutes."""

    help = "Planifie les échéances de commande (5 min) et le suivi du séquestre (10 min)."

    def handle(self, *args, **options):
        """Utilise un identifiant fixe pour que la commande reste idempotente."""
        scheduler = get_scheduler("default")
        scheduler.cron(
            "*/5 * * * *",
            func=traiter_echeances_commandes,
            id="traiter-echeances-commandes",
            queue_name="default",
            repeat=None,
        )
        # Séquestre : relecture des reversements et remboursements, nouveaux
        # essais après échec, reversements en attente d'un compte vendeur.
        scheduler.cron(
            "*/10 * * * *",
            func=suivre_sequestre,
            id="suivre-sequestre",
            queue_name="default",
            repeat=None,
        )
        self.stdout.write(self.style.SUCCESS("Échéances de commandes et séquestre planifiés."))
