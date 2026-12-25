"""Routes des litiges (toutes sous le préfixe /v1/)."""
from django.urls import path

from .views import (
    DecisionLitigeView,
    FileLitigesModerationView,
    LitigeDetailView,
    MesLitigesView,
    OuvrirLitigeView,
    RepondreLitigeView,
)

urlpatterns = [
    path("commandes/<int:id>/litige", OuvrirLitigeView.as_view(), name="commande-litige"),
    path("litiges", MesLitigesView.as_view(), name="litiges"),
    path("litiges/<int:id>", LitigeDetailView.as_view(), name="litige-detail"),
    path("litiges/<int:id>/reponse", RepondreLitigeView.as_view(), name="litige-reponse"),
    path("moderation/litiges", FileLitigesModerationView.as_view(), name="moderation-litiges"),
    path(
        "moderation/litiges/<int:id>/decision",
        DecisionLitigeView.as_view(),
        name="moderation-litige-decision",
    ),
]
