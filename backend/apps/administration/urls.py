"""Routes d'administration API."""
from django.urls import path

from .pilotage import (
    JournalModerateurView,
    JournalView,
    ParametresAdminView,
    StatistiquesView,
)
from .promotions import PromotionDetailView, PromotionsView, TerminerPromotionView
from .views import (
    RoleUtilisateurView,
    SuspensionUtilisateurView,
    UtilisateursAdministrationView,
)

urlpatterns = [
    path(
        "admin/utilisateurs",
        UtilisateursAdministrationView.as_view(),
        name="admin-utilisateurs",
    ),
    path(
        "admin/utilisateurs/<int:id>/suspendre",
        SuspensionUtilisateurView.as_view(),
        name="admin-utilisateur-suspendre",
    ),
    path(
        "admin/utilisateurs/<int:id>/role",
        RoleUtilisateurView.as_view(),
        name="admin-utilisateur-role",
    ),
    # Pilotage (D2)
    path("admin/statistiques", StatistiquesView.as_view(), name="admin-statistiques"),
    path("admin/parametres", ParametresAdminView.as_view(), name="admin-parametres"),
    path("admin/journal", JournalView.as_view(), name="admin-journal"),
    path(
        "admin/moderateurs/<int:id>/journal",
        JournalModerateurView.as_view(),
        name="admin-moderateur-journal",
    ),
    path("admin/promotions", PromotionsView.as_view(), name="admin-promotions"),
    path(
        "admin/promotions/<int:id>", PromotionDetailView.as_view(), name="admin-promotion-detail"
    ),
    path(
        "admin/promotions/<int:id>/terminer",
        TerminerPromotionView.as_view(),
        name="admin-promotion-terminer",
    ),
]
