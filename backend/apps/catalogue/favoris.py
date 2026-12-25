"""Favoris (D3) : un utilisateur met des annonces de côté.

- GET    /v1/favoris               : mes favoris encore en vente (paginé) ;
- POST   /v1/favoris {annonce_id}  : ajout (idempotent, 204) ;
- DELETE /v1/favoris/{annonce_id}  : retrait (idempotent, 204).

Seule une annonce publique (« active ») peut être ajoutée. Une annonce qui
n'est plus en vente reste en base mais disparaît de la liste.
"""
from django.db import IntegrityError, transaction
from drf_spectacular.utils import extend_schema, extend_schema_serializer
from rest_framework import serializers, status
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import ErreurSerializer

from .models import Annonce, Favori
from .serializers import AnnonceSerializer


@extend_schema_serializer(component_name="FavoriRequest")
class FavoriSerializer(serializers.Serializer):
    annonce_id = serializers.IntegerField(min_value=1)


class FavorisView(ListAPIView):
    """Liste et ajout des favoris du compte connecté."""

    permission_classes = [IsAuthenticated]
    serializer_class = AnnonceSerializer

    @extend_schema(tags=["Social"], operation_id="favoris_list",
                   summary="Lister mes annonces favorites")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        """Annonces actives en favori, de la plus récemment ajoutée à la plus ancienne."""
        return (
            Annonce.objects.filter(
                favoris__utilisateur=self.request.user, statut=Annonce.Statut.ACTIVE
            )
            .select_related("vendeur", "categorie")
            .prefetch_related("images")
            .order_by("-favoris__created_at", "-id")
        )

    @extend_schema(
        tags=["Social"],
        request=FavoriSerializer,
        responses={204: None, 401: ErreurSerializer, 422: ErreurSerializer},
        operation_id="favoris_create",
        summary="Ajouter une annonce aux favoris",
    )
    def post(self, request):
        serializer = FavoriSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        annonce_id = serializer.validated_data["annonce_id"]
        if not Annonce.objects.filter(pk=annonce_id, statut=Annonce.Statut.ACTIVE).exists():
            raise serializers.ValidationError({"annonce_id": ["Annonce introuvable."]})
        try:
            with transaction.atomic():
                Favori.objects.get_or_create(utilisateur=request.user, annonce_id=annonce_id)
        except IntegrityError:
            pass  # deux clics simultanés : le favori existe déjà, c'est le but.
        return Response(status=status.HTTP_204_NO_CONTENT)


class FavoriDetailView(APIView):
    """Retrait d'un favori."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Social"],
        responses={204: None, 401: ErreurSerializer},
        operation_id="favoris_destroy",
        summary="Retirer une annonce des favoris",
    )
    def delete(self, request, annonce_id):
        Favori.objects.filter(utilisateur=request.user, annonce_id=annonce_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
