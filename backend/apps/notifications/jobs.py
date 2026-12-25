"""Fonctions planifiées par RQ Scheduler."""
from django.core.management import call_command


def traiter_echeances_commandes():
    """Délègue les échéances à la commande idempotente déjà testée du domaine."""
    call_command("traiter_echeances_commandes")


def suivre_sequestre():
    """Fait avancer reversements et remboursements en attente (séquestre, B2)."""
    from apps.paiements.sequestre import suivre_sequestre as suivre

    suivre()
