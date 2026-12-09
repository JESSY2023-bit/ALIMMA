"""Paramètres locaux de développement."""
from .base import *  # noqa: F401,F403

DEBUG = True
# En local, la route /v1/dev/paiements/{ref}/simuler permet de confirmer ou
# de faire échouer un paiement de la passerelle simulée sans téléphone réel.
PAIEMENT_SIMULATION_ACTIVE = True
MEDIA_BACKEND = __import__("os").environ.get("MEDIA_BACKEND", "local").lower()
ALLOWED_HOSTS = [
    host.strip()
    for host in __import__("os").environ.get(
        "ALLOWED_HOSTS", "localhost,127.0.0.1,testserver"
    ).split(",")
    if host.strip()
]
# Seules les origines frontales locales sont autorisées par défaut ; une
# variable d'environnement permet d'ajouter un port de développement.
CORS_ALLOWED_ORIGINS = [
    origin for origin in __import__("os").environ.get(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",") if origin
]
