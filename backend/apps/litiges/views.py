"""Routes HTTP des litiges.

- POST /v1/commandes/{id}/litige           : l'acheteur ouvre un litige ;
- GET  /v1/litiges                          : mes litiges (acheteur ou vendeur) ;
- GET  /v1/litiges/{id}                     : un dossier (parties ou modération) ;
- POST /v1/litiges/{id}/reponse             : réponse unique du vendeur ;
- GET  /v1/moderation/litiges               : file de la modération, plus ancien d'abord ;
- POST /v1/moderation/litiges/{id}/decision : décision vendeur | acheteur | partiel.

Un dossier invisible pour l'appelant répond 404 (et non 403) : on ne révèle
pas l'existence d'un litige qui ne le concerne pas.
"""
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import TelephoneVerifie
from apps.accounts.serializers import ErreurSerializer
from apps.commandes.views import commande_visible_pour
from apps.moderation.permissions import EstModerateurOuAdmin

from .models import Litige, PieceLitige
from .serializers import (
    LitigeDecisionSerializer,
    LitigeOuvertureSerializer,
    LitigeReponseSerializer,
    LitigeSerializer,
)
from .services import ouvrir_litige, repondre, trancher

ROLES_MODERATION = {"moderateur", "administrateur"}


def _litiges():
    """Requête de base : dossier, commande et pièces chargés en une fois."""
    return Litige.objects.select_related("commande").prefetch_related(
        Prefetch("pieces", queryset=PieceLitige.objects.select_related("litige__commande"))
    )


def litige_visible_pour(utilisateur, litige_id):
    """Le dossier pour une partie ou la modération ; sinon 404."""
    litiges = _litiges()
    if getattr(utilisateur, "role", None) not in ROLES_MODERATION:
        litiges = litiges.filter(
            Q(commande__acheteur=utilisateur) | Q(commande__vendeur=utilisateur)
        )
    return get_object_or_404(litiges, pk=litige_id)


class OuvrirLitigeView(APIView):
    """L'acheteur conteste la livraison d'une commande."""

    permission_classes = [IsAuthenticated, TelephoneVerifie]

    @extend_schema(
        tags=["Litiges"],
        request={"multipart/form-data": LitigeOuvertureSerializer,
                 "application/json": LitigeOuvertureSerializer},
        responses={201: LitigeSerializer, 401: ErreurSerializer, 403: ErreurSerializer,
                   404: ErreurSerializer, 409: ErreurSerializer, 422: ErreurSerializer},
        operation_id="commandes_litige_create",
        summary="Ouvrir un litige sur une commande livrée",
    )
    def post(self, request, id):
        commande = commande_visible_pour(request.user, id)
        serializer = LitigeOuvertureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        litige = ouvrir_litige(
            commande=commande, acheteur=request.user, **serializer.validated_data
        )
        return Response(
            LitigeSerializer(litige_visible_pour(request.user, litige.id)).data,
            status=status.HTTP_201_CREATED,
        )


class MesLitigesView(APIView):
    """Litiges où le compte connecté est acheteur ou vendeur."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Litiges"],
        responses={200: LitigeSerializer(many=True), 401: ErreurSerializer},
        operation_id="litiges_list",
        summary="Lister mes litiges",
    )
    def get(self, request):
        litiges = _litiges().filter(
            Q(commande__acheteur=request.user) | Q(commande__vendeur=request.user)
        ).order_by("-created_at", "-id")
        return Response(LitigeSerializer(litiges, many=True).data)


class LitigeDetailView(APIView):
    """Un dossier de litige."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Litiges"],
        responses={200: LitigeSerializer, 401: ErreurSerializer, 404: ErreurSerializer},
        operation_id="litiges_retrieve",
        summary="Consulter un litige",
    )
    def get(self, request, id):
        return Response(LitigeSerializer(litige_visible_pour(request.user, id)).data)


class RepondreLitigeView(APIView):
    """Réponse unique du vendeur, sous 48 h."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Litiges"],
        request={"multipart/form-data": LitigeReponseSerializer,
                 "application/json": LitigeReponseSerializer},
        responses={200: LitigeSerializer, 401: ErreurSerializer, 403: ErreurSerializer,
                   404: ErreurSerializer, 409: ErreurSerializer, 422: ErreurSerializer},
        operation_id="litiges_reponse_create",
        summary="Répondre à un litige (vendeur, une seule fois)",
    )
    def post(self, request, id):
        litige = litige_visible_pour(request.user, id)
        serializer = LitigeReponseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        repondre(litige=litige, vendeur=request.user, **serializer.validated_data)
        return Response(LitigeSerializer(litige_visible_pour(request.user, id)).data)


class FileLitigesModerationView(APIView):
    """File de la modération, du plus ancien au plus récent."""

    permission_classes = [IsAuthenticated, EstModerateurOuAdmin]

    @extend_schema(
        tags=["Modération"],
        parameters=[
            OpenApiParameter(
                "statut", OpenApiTypes.STR, enum=["ouverts", "resolus"],
                description="« ouverts » par défaut.",
            )
        ],
        responses={200: LitigeSerializer(many=True), 401: ErreurSerializer,
                   403: ErreurSerializer, 422: ErreurSerializer},
        operation_id="moderation_litiges_list",
        summary="File des litiges à arbitrer",
    )
    def get(self, request):
        filtre = request.query_params.get("statut", "ouverts")
        if filtre not in ("ouverts", "resolus"):
            raise ValidationError({"statut": ["Valeur attendue : ouverts ou resolus."]})
        litiges = _litiges()
        if filtre == "ouverts":
            litiges = litiges.filter(statut__in=Litige.STATUTS_OUVERTS)
        else:
            litiges = litiges.exclude(statut__in=Litige.STATUTS_OUVERTS)
        return Response(
            LitigeSerializer(litiges.order_by("created_at", "id"), many=True).data
        )


class DecisionLitigeView(APIView):
    """Arbitrage : vendeur, acheteur ou remboursement partiel."""

    permission_classes = [IsAuthenticated, EstModerateurOuAdmin]

    @extend_schema(
        tags=["Modération"],
        request=LitigeDecisionSerializer,
        responses={200: LitigeSerializer, 401: ErreurSerializer, 403: ErreurSerializer,
                   404: ErreurSerializer, 409: ErreurSerializer, 422: ErreurSerializer},
        operation_id="moderation_litiges_decision_create",
        summary="Trancher un litige",
    )
    def post(self, request, id):
        litige = litige_visible_pour(request.user, id)
        serializer = LitigeDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        trancher(litige=litige, moderateur=request.user, **serializer.validated_data)
        return Response(LitigeSerializer(litige_visible_pour(request.user, id)).data)
