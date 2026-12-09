"""Routes de modération."""
from django.urls import path

from .views import (
    AnnoncesModerationView,
    DecisionAnnonceModerationView,
    SignalementsModerationView,
    SignalementsView,
    TraiterSignalementView,
)

urlpatterns = [
    path("moderation/annonces", AnnoncesModerationView.as_view(), name="moderation-annonces"),
    path(
        "moderation/annonces/<int:id>/decision",
        DecisionAnnonceModerationView.as_view(),
        name="moderation-annonce-decision",
    ),
    path("signalements", SignalementsView.as_view(), name="signalements"),
    path(
        "moderation/signalements",
        SignalementsModerationView.as_view(),
        name="moderation-signalements",
    ),
    path(
        "moderation/signalements/<int:id>/traiter",
        TraiterSignalementView.as_view(),
        name="moderation-signalement-traiter",
    ),
]
