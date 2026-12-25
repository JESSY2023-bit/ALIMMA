"""Routes des avis (sous /v1/)."""
from django.urls import path

from .views import AvisVendeurView, AvisView

urlpatterns = [
    path("avis", AvisView.as_view(), name="avis"),
    path("utilisateurs/<int:id>/avis", AvisVendeurView.as_view(), name="utilisateur-avis"),
]
