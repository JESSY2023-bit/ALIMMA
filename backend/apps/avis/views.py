"""Routes des avis.

- POST /v1/avis                     : l'acheteur note le vendeur (commande terminée) ;
- GET  /v1/utilisateurs/{id}/avis   : avis visibles reçus par un vendeur (public, paginé).
"""
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import ErreurSerializer
from apps.commandes.views import commande_visible_pour

from .models import Avis
from .serializers import AvisCreationSerializer, AvisSerializer
from .services import laisser_avis


class AvisView(APIView):
    """Création d'un avis par l'acheteur."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Avis & Réputation"],
        request=AvisCreationSerializer,
        responses={201: AvisSerializer, 401: ErreurSerializer, 403: ErreurSerializer,
                   404: ErreurSerializer, 409: ErreurSerializer, 422: ErreurSerializer},
        operation_id="avis_create",
        summary="Laisser un avis sur le vendeur après une commande terminée",
    )
    def post(self, request):
        serializer = AvisCreationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        # 404 si la commande n'est pas visible : on ne révèle pas son existence.
        commande = commande_visible_pour(request.user, donnees["commande_id"])
        avis = laisser_avis(
            commande=commande,
            acheteur=request.user,
            note=donnees["note"],
            commentaire=donnees.get("commentaire"),
        )
        return Response(AvisSerializer(avis).data, status=status.HTTP_201_CREATED)


class AvisVendeurView(ListAPIView):
    """Avis visibles reçus par un vendeur, du plus récent au plus ancien."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "public"
    serializer_class = AvisSerializer

    @extend_schema(
        tags=["Avis & Réputation"],
        auth=[],
        operation_id="utilisateurs_avis_list",
        summary="Lister les avis reçus par un vendeur",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        return (
            Avis.objects.filter(vendeur_id=self.kwargs["id"], masque=False)
            .select_related("auteur")
            .order_by("-created_at", "-id")
        )
