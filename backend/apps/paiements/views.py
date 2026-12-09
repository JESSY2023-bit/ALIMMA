"""Routes HTTP du paiement Mobile Money.

- POST /v1/commandes/{id}/paiement     : l'acheteur lance (ou relance) le paiement ;
- GET  /v1/commandes/{id}/paiement     : suivi du statut (le frontend interroge toutes les 5 s) ;
- POST /v1/paiements/webhook/{fournisseur} : notifications signées de l'agrégateur ;
- POST /v1/dev/paiements/{ref}/simuler : développement uniquement, décide de l'issue
  d'un paiement simulé.
"""
from drf_spectacular.utils import OpenApiResponse, extend_schema
from django.conf import settings
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import TelephoneVerifie
from apps.accounts.serializers import ErreurSerializer
from apps.commandes.views import commande_visible_pour

from .models import TentativePaiement
from .passerelles import ErreurPasserelle, obtenir_passerelle
from .passerelles.simulee import PasserelleSimulee
from .serializers import (
    PaiementInitSerializer,
    PaiementSimulationSerializer,
    PaiementStatutSerializer,
    statut_paiement,
)
from .services import actualiser_depuis_passerelle, initier_paiement, traiter_webhook


class PaiementCommandeView(APIView):
    """Lance ou suit le paiement Mobile Money d'une commande."""

    def get_permissions(self):
        """Payer exige un numéro vérifié ; consulter le suivi, un simple compte."""
        if self.request.method == "POST":
            return [IsAuthenticated(), TelephoneVerifie()]
        return [IsAuthenticated()]

    def get_throttles(self):
        """Limite les relances : chacune déclenche une invite sur un téléphone."""
        self.throttle_scope = "paiement" if self.request.method == "POST" else None
        return super().get_throttles()

    @extend_schema(
        tags=["Paiements"],
        request=PaiementInitSerializer,
        responses={
            202: PaiementStatutSerializer,
            401: ErreurSerializer,
            403: ErreurSerializer,
            404: ErreurSerializer,
            409: ErreurSerializer,
            422: ErreurSerializer,
            429: ErreurSerializer,
            502: ErreurSerializer,
        },
        operation_id="commandes_paiement_create",
        summary="Payer une commande par Mobile Money (MTN ou Orange)",
    )
    def post(self, request, id):
        """Envoie l'invite de paiement sur le téléphone indiqué par l'acheteur."""
        commande = commande_visible_pour(request.user, id)
        if commande.acheteur_id != request.user.id:
            # Le vendeur voit la commande mais ne peut évidemment pas la payer.
            raise PermissionDenied("Seul l'acheteur peut payer cette commande.")
        serializer = PaiementInitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tentative = initier_paiement(commande=commande, **serializer.validated_data)
        return Response(
            statut_paiement(tentative.paiement), status=status.HTTP_202_ACCEPTED
        )

    @extend_schema(
        tags=["Paiements"],
        responses={200: PaiementStatutSerializer, 401: ErreurSerializer, 404: ErreurSerializer},
        operation_id="commandes_paiement_retrieve",
        summary="Suivre le paiement d'une commande",
    )
    def get(self, request, id):
        """Retourne le statut ; relit la passerelle si un webhook semble perdu."""
        commande = commande_visible_pour(request.user, id)
        paiement = commande.paiement
        derniere = paiement.tentatives.order_by("-created_at", "-id").first()
        if derniere is not None:
            actualiser_depuis_passerelle(derniere)
            paiement.refresh_from_db()
        return Response(statut_paiement(paiement))


class WebhookPaiementView(APIView):
    """Reçoit les notifications de l'agrégateur de paiement.

    Route publique par nature : l'authentification repose sur la signature
    HMAC du corps, vérifiée par la passerelle. Pas de JWT, pas de limitation de
    débit (l'agrégateur réessaie lui-même en cas d'échec).
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    @extend_schema(
        tags=["Paiements"],
        request=None,
        responses={
            200: OpenApiResponse(description="Événement enregistré."),
            403: ErreurSerializer,
            404: ErreurSerializer,
        },
        operation_id="paiements_webhook",
        summary="Webhook signé de l'agrégateur de paiement",
        auth=[],
    )
    def post(self, request, fournisseur):
        """Toujours 200 une fois l'événement enregistré, 403 si la signature est fausse."""
        passerelle = obtenir_passerelle(fournisseur)
        if passerelle is None:
            raise NotFound("Fournisseur de paiement inconnu.")
        # request.body est lu brut : la signature porte sur les octets exacts.
        if not traiter_webhook(passerelle, request.body, request.headers):
            return Response(
                {"code": "INVALID_SIGNATURE", "message": "Signature du webhook invalide."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response({"recu": True})


class SimulationPaiementView(APIView):
    """Décide de l'issue d'un paiement simulé (développement uniquement).

    La route renvoie 404 dès que ``PAIEMENT_SIMULATION_ACTIVE`` est faux, ce
    qui est toujours le cas en production (forcé dans prod.py).
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Paiements"],
        request=PaiementSimulationSerializer,
        responses={200: PaiementStatutSerializer, 404: ErreurSerializer, 422: ErreurSerializer},
        operation_id="dev_paiements_simuler",
        summary="[Dev] Simuler la réussite ou l'échec d'un paiement",
        auth=[],
    )
    def post(self, request, reference):
        """Construit un webhook signé et le fait passer par le vrai traitement."""
        if not settings.PAIEMENT_SIMULATION_ACTIVE:
            raise NotFound()
        try:
            tentative = TentativePaiement.objects.select_related("paiement").get(
                reference=reference, passerelle=PasserelleSimulee.nom
            )
        except TentativePaiement.DoesNotExist as exc:
            raise NotFound("Paiement simulé introuvable.") from exc
        serializer = PaiementSimulationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        passerelle = PasserelleSimulee()
        try:
            corps, entetes = passerelle.simuler(
                reference,
                serializer.validated_data["resultat"],
                serializer.validated_data.get("montant"),
            )
        except ErreurPasserelle as exc:
            raise NotFound("Paiement simulé expiré.") from exc
        traiter_webhook(passerelle, corps, entetes)
        tentative.paiement.refresh_from_db()
        return Response(statut_paiement(tentative.paiement))
