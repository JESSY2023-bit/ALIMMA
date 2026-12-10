"""Catégories publiques et contact du vendeur (écarts front D-026 et D-032).

- GET /v1/categories                : arborescence publique (lecture seule) ;
- GET /v1/annonces/{id}/contact     : téléphone du vendeur et lien WhatsApp.

Le numéro du vendeur n'apparaît jamais dans les annonces publiques : il faut
être connecté avec un téléphone vérifié, et le nombre de demandes est limité
(throttle « contact ») pour empêcher d'aspirer les numéros de la plateforme.
"""
from urllib.parse import quote

from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import TelephoneVerifie
from apps.accounts.serializers import ErreurSerializer

from .models import Annonce, Categorie
from .serializers import CategorieSerializer


class CategoriesPubliquesView(APIView):
    """Catégories racines et leurs sous-catégories, pour les filtres et la publication."""

    permission_classes = [AllowAny]
    throttle_scope = "public"

    @extend_schema(
        tags=["Annonces"],
        auth=[],
        responses={200: CategorieSerializer(many=True), 429: ErreurSerializer},
        operation_id="categories_list",
        summary="Lister les catégories (public)",
    )
    def get(self, request):
        categories = (
            Categorie.objects.filter(parent__isnull=True)
            .prefetch_related("enfants")
            .order_by("ordre_affichage", "nom", "id")
        )
        return Response(CategorieSerializer(categories, many=True).data)


def lien_whatsapp(telephone, titre):
    """Lien wa.me avec un premier message déjà rédigé pour l'acheteur."""
    chiffres = "".join(c for c in telephone if c.isdigit())
    message = f"Bonjour, je suis intéressé(e) par votre annonce « {titre} » sur ALIMMA."
    return f"https://wa.me/{chiffres}?text={quote(message)}"


class ContactVendeurView(APIView):
    """Coordonnées du vendeur d'une annonce en vente."""

    permission_classes = [IsAuthenticated, TelephoneVerifie]
    throttle_scope = "contact"

    @extend_schema(
        tags=["Annonces"],
        responses={200: OpenApiTypes.OBJECT, 401: ErreurSerializer, 403: ErreurSerializer,
                   404: ErreurSerializer, 429: ErreurSerializer},
        operation_id="annonces_contact_retrieve",
        summary="Contacter le vendeur (téléphone, WhatsApp)",
    )
    def get(self, request, id):
        """Seulement pour une annonce active : une annonce vendue ne se négocie plus."""
        annonce = (
            Annonce.objects.select_related("vendeur")
            .filter(pk=id, statut=Annonce.Statut.ACTIVE, vendeur__est_actif=True)
            .first()
        )
        if annonce is None:
            raise NotFound("Annonce introuvable ou plus en vente.")
        vendeur = annonce.vendeur
        return Response(
            {
                "vendeur_nom": vendeur.nom,
                "telephone": vendeur.telephone,
                "whatsapp_url": lien_whatsapp(vendeur.telephone, annonce.titre),
            }
        )
