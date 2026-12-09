"""Routes du paiement Mobile Money (toutes sous le préfixe /v1/)."""
from django.urls import path

from .views import PaiementCommandeView, SimulationPaiementView, WebhookPaiementView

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
]
