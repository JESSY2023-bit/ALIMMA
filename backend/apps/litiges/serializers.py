"""Sérialiseurs des litiges : entrées validées et dossier renvoyé aux parties."""
from django.conf import settings
from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from .models import Litige, PieceLitige


def _valider_photos(photos):
    """Mêmes règles que les photos d'annonce : 5 Mo maximum, JPEG/PNG/WebP."""
    if len(photos) > settings.LITIGE_MAX_PIECES:
        raise serializers.ValidationError(
            f"{settings.LITIGE_MAX_PIECES} photos au maximum par personne."
        )
    for photo in photos:
        if photo.size > settings.ANNONCE_IMAGE_MAX_SIZE:
            raise serializers.ValidationError("Chaque photo ne doit pas dépasser 5 Mo.")
        if photo.content_type not in settings.ANNONCE_IMAGE_ALLOWED_MIME_TYPES:
            raise serializers.ValidationError("Le format doit être JPEG, PNG ou WebP.")
    return photos


@extend_schema_serializer(component_name="LitigeOuvertureRequest")
class LitigeOuvertureSerializer(serializers.Serializer):
    """Ouverture par l'acheteur (multipart si des photos sont jointes)."""

    motif = serializers.ChoiceField(choices=Litige.Motif.choices)
    description = serializers.CharField(min_length=10, max_length=2000)
    photos = serializers.ListField(
        child=serializers.ImageField(), required=False, default=list
    )

    def validate_photos(self, photos):
        return _valider_photos(photos)


@extend_schema_serializer(component_name="LitigeReponseRequest")
class LitigeReponseSerializer(serializers.Serializer):
    """Réponse unique du vendeur."""

    texte = serializers.CharField(min_length=5, max_length=2000)
    photos = serializers.ListField(
        child=serializers.ImageField(), required=False, default=list
    )

    def validate_photos(self, photos):
        return _valider_photos(photos)


@extend_schema_serializer(component_name="LitigeDecisionRequest")
class LitigeDecisionSerializer(serializers.Serializer):
    """Décision de la modération."""

    issue = serializers.ChoiceField(
        choices=(("vendeur", "vendeur"), ("acheteur", "acheteur"), ("partiel", "partiel"))
    )
    montant_rembourse = serializers.IntegerField(
        min_value=1, required=False, help_text="Obligatoire (et seulement) pour « partiel »."
    )
    motif = serializers.CharField(min_length=5, max_length=1000)

    def validate(self, attrs):
        """Un montant n'a de sens que pour une décision partielle."""
        partiel = attrs["issue"] == "partiel"
        if partiel and "montant_rembourse" not in attrs:
            raise serializers.ValidationError(
                {"montant_rembourse": ["Indiquez le montant à rembourser à l'acheteur."]}
            )
        if not partiel and "montant_rembourse" in attrs:
            raise serializers.ValidationError(
                {"montant_rembourse": ["Le montant ne s'indique que pour une décision partielle."]}
            )
        return attrs


@extend_schema_serializer(component_name="PieceLitige")
class PieceLitigeSerializer(serializers.ModelSerializer):
    """Photo du dossier, avec le rôle de son auteur (pas son identité)."""

    auteur = serializers.SerializerMethodField()

    class Meta:
        model = PieceLitige
        fields = ("url", "auteur", "created_at")

    @extend_schema_field(serializers.ChoiceField(choices=("acheteur", "vendeur")))
    def get_auteur(self, piece):
        return "acheteur" if piece.auteur_id == piece.litige.commande.acheteur_id else "vendeur"


@extend_schema_serializer(component_name="Litige")
class LitigeSerializer(serializers.ModelSerializer):
    """Dossier complet, visible des deux parties et de la modération."""

    commande_id = serializers.IntegerField(read_only=True)
    pieces = PieceLitigeSerializer(many=True, read_only=True)

    class Meta:
        model = Litige
        fields = (
            "id",
            "commande_id",
            "motif",
            "description",
            "statut",
            "reponse_vendeur",
            "reponse_at",
            "date_limite_reponse",
            "decision_motif",
            "montant_rembourse",
            "resolu_at",
            "created_at",
            "pieces",
        )
