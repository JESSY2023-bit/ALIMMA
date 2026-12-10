"""Configuration de l'application des avis."""
from django.apps import AppConfig


class AvisConfig(AppConfig):
    """Déclare le domaine de la réputation des vendeurs."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.avis"
