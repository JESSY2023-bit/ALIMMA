"""Routes HTTP du paiement Mobile Money.

- POST /v1/commandes/{id}/paiement     : l'acheteur lance (ou relance) le paiement ;
- GET  /v1/commandes/{id}/paiement     : suivi du statut (le frontend interroge toutes les 5 s) ;
- POST /v1/paiements/webhook/{fournisseur} : notifications signées de l'agrégateur ;
- POST /v1/dev/paiements/{ref}/simuler : développement uniquement, décide de l'issue
  d'un paiement simulé ;
- GET  /v1/vendeur/reversements          : relevé des versements du vendeur (B2) ;
- GET/PUT /v1/vendeur/compte-reversement  : compte Mobile Money qui reçoit les ventes,
  modifiable seulement avec le code SMS de POST …/compte-reversement/code.
"""
from drf_spectacular.utils import OpenApiResponse, extend_schema
from django.conf import settings
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import TelephoneVerifie
from apps.accounts.serializers import ErreurSerializer
from apps.accounts.services import OtpService, verifier_second_facteur
from apps.commandes.views import commande_visible_pour
from apps.notifications.services import notifier

from .models import CompteReversement, MouvementSequestre, TentativePaiement
from .passerelles import ErreurPasserelle, obtenir_passerelle
from .passerelles.simulee import PasserelleSimulee
from .serializers import (
    CompteReversementModificationSerializer,
    CompteReversementSerializer,
    PaiementInitSerializer,
    PaiementSimulationSerializer,
    PaiementStatutSerializer,
    ReversementSerializer,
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


class CodeCompteReversementView(APIView):
    """Envoie par SMS le code qui confirmera le changement de compte."""

    permission_classes = [IsAuthenticated, TelephoneVerifie]
    throttle_scope = "otp"

    @extend_schema(
        tags=["Vendeur"],
        request=None,
        responses={
            202: OpenApiResponse(description="Code envoyé par SMS"),
            401: ErreurSerializer,
            403: ErreurSerializer,
            429: ErreurSerializer,
        },
        operation_id="vendeur_compte_reversement_code",
        summary="Recevoir le code SMS de modification du compte de reversement",
    )
    def post(self, request):
        """Le code part sur le téléphone du compte ALIMMA, pas sur le nouveau numéro."""
        OtpService.envoyer(request.user, OtpService.COMPTE_REVERSEMENT)
        return Response(
            {"message": "Un code de confirmation a été envoyé par SMS."},
            status=status.HTTP_202_ACCEPTED,
        )


class CompteReversementView(APIView):
    """Consulte ou remplace le compte Mobile Money qui reçoit les ventes."""

    permission_classes = [IsAuthenticated, TelephoneVerifie]

    def get_throttles(self):
        """Limite les essais de code sur la modification du compte."""
        self.throttle_scope = "paiement" if self.request.method == "PUT" else None
        return super().get_throttles()

    @extend_schema(
        tags=["Vendeur"],
        responses={
            200: CompteReversementSerializer,
            401: ErreurSerializer,
            403: ErreurSerializer,
            404: ErreurSerializer,
        },
        operation_id="vendeur_compte_reversement_retrieve",
        summary="Voir mon compte de reversement",
    )
    def get(self, request):
        """Renvoie le compte avec un numéro masqué, ou 404 s'il n'existe pas."""
        compte = CompteReversement.objects.filter(utilisateur=request.user).first()
        if compte is None:
            raise NotFound("Aucun compte de reversement n'est configuré.")
        return Response(CompteReversementSerializer(compte).data)

    @extend_schema(
        tags=["Vendeur"],
        request=CompteReversementModificationSerializer,
        responses={
            200: CompteReversementSerializer,
            401: ErreurSerializer,
            403: ErreurSerializer,
            422: ErreurSerializer,
            429: ErreurSerializer,
        },
        operation_id="vendeur_compte_reversement_update",
        summary="Créer ou remplacer mon compte de reversement (code SMS requis)",
    )
    def put(self, request):
        """Enregistre le compte après vérification du code, puis alerte par SMS."""
        serializer = CompteReversementModificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        if not verifier_second_facteur(
            request.user, donnees["code"], OtpService.COMPTE_REVERSEMENT
        ):
            # Erreur de validation sur le champ « code » (422), et non 401 : le
            # frontend déconnecterait l'utilisateur à tort.
            raise ValidationError({"code": ["Code de vérification invalide ou expiré."]})
        compte, _ = CompteReversement.objects.update_or_create(
            utilisateur=request.user,
            defaults={
                "operateur": donnees["operateur"],
                "numero": donnees["numero"],
                "nom_titulaire": donnees["nom_titulaire"],
            },
        )
        # Alerte sur le téléphone du compte : si ce n'est pas le vendeur qui a
        # fait le changement, il a le délai de sécurité pour réagir.
        notifier(
            request.user,
            "compte_reversement_modifie",
            {"operateur": compte.operateur.upper(), "fin_numero": compte.numero[-3:]},
            canaux=("sms", "email"),
        )
        return Response(CompteReversementSerializer(compte).data)


class ReversementsVendeurView(ListAPIView):
    """Relevé paginé des versements reçus (ou en cours) par le vendeur."""

    permission_classes = [IsAuthenticated]
    serializer_class = ReversementSerializer

    @extend_schema(
        tags=["Vendeur"],
        operation_id="vendeur_reversements_list",
        summary="Relevé de mes reversements",
    )
    def get(self, request, *args, **kwargs):
        """Liste paginée, du plus récent au plus ancien."""
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        """Uniquement les versements des ventes du compte connecté."""
        return MouvementSequestre.objects.filter(
            type=MouvementSequestre.Type.REVERSEMENT,
            commande__vendeur=self.request.user,
        ).order_by("-created_at", "-id")
