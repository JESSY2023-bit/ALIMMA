"""Configuration de l'application des paiements Mobile Money."""
from django.apps import AppConfig


class PaiementsConfig(AppConfig):
    """Déclare le domaine des encaissements via une passerelle (agrégateur)."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.paiements"
