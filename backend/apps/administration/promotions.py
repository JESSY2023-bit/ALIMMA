"""Codes promo globaux gérés par l'administrateur (US-057).

- GET    /v1/admin/promotions                : codes globaux, du plus récent au plus ancien ;
- POST   /v1/admin/promotions                : création (pourcentage OU montant fixe) ;
- POST   /v1/admin/promotions/{id}/terminer  : désactivation immédiate ;
- DELETE /v1/admin/promotions/{id}           : suppression d'un code jamais utilisé.

Un code déjà utilisé n'est jamais supprimé : les commandes qui l'ont reçu
gardent ainsi la trace de leur réduction. On le termine à la place.
Chaque action est tracée dans le journal de modération.
"""
from datetime import datetime, time
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import EstAdministrateur
from apps.accounts.serializers import ErreurSerializer
from apps.commandes.models import CodePromo

from .models import JournalModeration


class PromotionUtilisee(APIException):
    """Un code déjà appliqué à des commandes se termine, il ne se supprime pas."""

    status_code = 409
    default_code = "PROMO_USED"
    default_detail = "Ce code a déjà servi : terminez-le au lieu de le supprimer."


class PromotionSerializer(serializers.ModelSerializer):
    """Code promo global ; les dates sont des jours (Africa/Douala), bornes incluses."""

    # Champ déclaré à la main : sans cela, Django ajoute son propre contrôle
    # d'unicité (sensible à la casse, message générique) avant validate_code.
    code = serializers.CharField(max_length=30)
    date_debut = serializers.DateField(write_only=True)
    date_fin = serializers.DateField(write_only=True)
    debut = serializers.DateTimeField(source="date_debut", read_only=True)
    fin = serializers.DateTimeField(source="date_fin", read_only=True)
    reduction_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal(1), max_value=Decimal(90),
        required=False, allow_null=True,
    )
    reduction_montant = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    usage_max = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    en_cours = serializers.SerializerMethodField()

    class Meta:
        model = CodePromo
        fields = ("id", "code", "reduction_pct", "reduction_montant", "date_debut", "date_fin",
                  "debut", "fin", "usage_max", "usage_actuel", "est_actif", "en_cours")
        read_only_fields = ("usage_actuel", "est_actif")

    def get_en_cours(self, promo) -> bool:
        """Vrai si le code s'applique maintenant (actif, dans ses dates, pas épuisé)."""
        maintenant = timezone.now()
        return bool(
            promo.est_actif
            and promo.date_debut <= maintenant <= promo.date_fin
            and (promo.usage_max is None or promo.usage_actuel < promo.usage_max)
        )

    def validate_code(self, code):
        code = code.strip().upper()
        if not code.replace("-", "").isalnum() or len(code) < 3:
            raise serializers.ValidationError("Lettres, chiffres et tirets, 3 caractères minimum.")
        if CodePromo.objects.filter(code__iexact=code).exists():
            raise serializers.ValidationError("Ce code existe déjà.")
        return code

    def validate(self, attrs):
        pct, montant = attrs.get("reduction_pct"), attrs.get("reduction_montant")
        if (pct is None) == (montant is None):
            raise serializers.ValidationError(
                {"reduction_pct": ["Indiquez un pourcentage OU un montant fixe, pas les deux."]}
            )
        if attrs["date_fin"] < attrs["date_debut"]:
            raise serializers.ValidationError(
                {"date_fin": ["La date de fin doit suivre la date de début."]}
            )
        if attrs["date_fin"] < timezone.localdate():
            raise serializers.ValidationError({"date_fin": ["La date de fin est passée."]})
        return attrs

    def create(self, validated_data):
        validated_data["date_debut"] = timezone.make_aware(
            datetime.combine(validated_data["date_debut"], time.min)
        )
        validated_data["date_fin"] = timezone.make_aware(
            datetime.combine(validated_data["date_fin"], time.max)
        )
        return CodePromo.objects.create(type=CodePromo.Type.GLOBALE, **validated_data)


def _journaliser(admin, action, promo):
    JournalModeration.objects.create(
        moderateur=admin, action=action, cible_type="code_promo", cible_id=promo.id,
        details=promo.code,
    )


class PromotionsView(ListAPIView):
    """Liste et création des codes promo globaux."""

    permission_classes = [IsAuthenticated, EstAdministrateur]
    serializer_class = PromotionSerializer

    def get_queryset(self):
        return CodePromo.objects.filter(type=CodePromo.Type.GLOBALE).order_by("-date_debut", "-id")

    @extend_schema(tags=["Administration"], operation_id="admin_promotions_list",
                   summary="Lister les codes promo globaux")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Administration"],
        request=PromotionSerializer,
        responses={201: PromotionSerializer, 401: ErreurSerializer, 403: ErreurSerializer,
                   422: ErreurSerializer},
        operation_id="admin_promotions_create",
        summary="Créer un code promo global (applicable sur tout le site)",
    )
    def post(self, request):
        serializer = PromotionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            promo = serializer.save()
            _journaliser(request.user, "promotion_creee", promo)
        return Response(PromotionSerializer(promo).data, status=status.HTTP_201_CREATED)


def _promotion(id_):
    promo = CodePromo.objects.select_for_update().filter(
        pk=id_, type=CodePromo.Type.GLOBALE
    ).first()
    if promo is None:
        raise NotFound("Code promo introuvable.")
    return promo


class PromotionDetailView(APIView):
    """Suppression d'un code jamais utilisé."""

    permission_classes = [IsAuthenticated, EstAdministrateur]

    @extend_schema(
        tags=["Administration"],
        responses={204: None, 404: ErreurSerializer, 409: ErreurSerializer},
        operation_id="admin_promotions_destroy",
        summary="Supprimer un code promo jamais utilisé",
    )
    def delete(self, request, id):
        with transaction.atomic():
            promo = _promotion(id)
            if promo.usage_actuel or promo.commandes.exists():
                raise PromotionUtilisee()
            _journaliser(request.user, "promotion_supprimee", promo)
            promo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TerminerPromotionView(APIView):
    """Désactive un code tout de suite (idempotent)."""

    permission_classes = [IsAuthenticated, EstAdministrateur]

    @extend_schema(
        tags=["Administration"],
        request=None,
        responses={200: PromotionSerializer, 404: ErreurSerializer},
        operation_id="admin_promotions_terminer",
        summary="Terminer un code promo",
    )
    def post(self, request, id):
        with transaction.atomic():
            promo = _promotion(id)
            if promo.est_actif:
                promo.est_actif = False
                promo.save(update_fields=["est_actif"])
                _journaliser(request.user, "promotion_terminee", promo)
        return Response(PromotionSerializer(promo).data)
