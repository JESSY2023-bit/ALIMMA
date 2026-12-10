"""Suivre un vendeur (US-041) : POST et DELETE /v1/follows/{vendeur_id}.

Les deux routes sont idempotentes (204). On ne suit que les comptes qui ont
un profil public, c'est-à-dire au moins une annonce, et jamais soi-même.
Le profil public indique ensuite ``est_suivi`` et ``nb_abonnes``.
"""
from django.db import IntegrityError, transaction
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalogue.models import Annonce

from .models import Abonnement
from .serializers import ErreurSerializer


class AbonnementView(APIView):
    """Suivre ou ne plus suivre un vendeur."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Social"],
        request=None,
        responses={204: None, 401: ErreurSerializer, 404: ErreurSerializer,
                   422: ErreurSerializer},
        operation_id="follows_create",
        summary="Suivre un vendeur",
    )
    def post(self, request, vendeur_id):
        if vendeur_id == request.user.id:
            raise ValidationError({"vendeur_id": ["Vous ne pouvez pas vous suivre vous-même."]})
        # Même règle que le profil public : un compte sans annonce reste invisible.
        if not Annonce.objects.filter(vendeur_id=vendeur_id, vendeur__est_actif=True).exists():
            raise NotFound("Vendeur introuvable.")
        try:
            with transaction.atomic():
                Abonnement.objects.get_or_create(suiveur=request.user, vendeur_id=vendeur_id)
        except IntegrityError:
            pass  # deux clics simultanés : l'abonnement existe déjà, c'est le but.
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        tags=["Social"],
        responses={204: None, 401: ErreurSerializer},
        operation_id="follows_destroy",
        summary="Ne plus suivre un vendeur",
    )
    def delete(self, request, vendeur_id):
        Abonnement.objects.filter(suiveur=request.user, vendeur_id=vendeur_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
