"""Routes du paiement Mobile Money (toutes sous le préfixe /v1/)."""
from django.urls import path

from .views import (
    CodeCompteReversementView,
    CompteReversementView,
    PaiementCommandeView,
    ReversementsVendeurView,
    SimulationPaiementView,
    WebhookPaiementView,
)

urlpatterns = [
    path("commandes/<int:id>/paiement", PaiementCommandeView.as_view(), name="commande-paiement"),
    path(
        "paiements/webhook/<slug:fournisseur>",
        WebhookPaiementView.as_view(),
        name="paiements-webhook",
    ),
    # Toujours déclarée pour que le contrat OpenAPI soit stable, mais la vue
    # répond 404 hors développement (PAIEMENT_SIMULATION_ACTIVE).
    path(
        "dev/paiements/<str:reference>/simuler",
        SimulationPaiementView.as_view(),
        name="dev-paiements-simuler",
    ),
    # Séquestre et reversement vendeur (B2).
    path("vendeur/reversements", ReversementsVendeurView.as_view(), name="vendeur-reversements"),
    path(
        "vendeur/compte-reversement",
        CompteReversementView.as_view(),
        name="vendeur-compte-reversement",
    ),
    path(
        "vendeur/compte-reversement/code",
        CodeCompteReversementView.as_view(),
        name="vendeur-compte-reversement-code",
    ),
]
