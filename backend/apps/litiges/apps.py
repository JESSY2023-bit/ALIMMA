"""Configuration de l'application des litiges."""
from django.apps import AppConfig


class LitigesConfig(AppConfig):
    """Déclare le domaine des litiges : ouverture, réponse, arbitrage."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.litiges"
