"""Sérialiseurs de modération."""
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_serializer


@extend_schema_serializer(component_name="DecisionModerationRequest")
class DecisionModerationSerializer(serializers.Serializer):
    """Valide la décision humaine appliquée à une annonce en attente."""

    decision = serializers.ChoiceField(choices=("valider", "rejeter"))
    motif = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate(self, attrs):
        """Exige une explication exploitable lorsque le vendeur est rejeté."""
        motif = attrs.get("motif", "").strip()
        if attrs["decision"] == "rejeter" and not motif:
            raise serializers.ValidationError(
                {"motif": "Le motif est obligatoire lors d'un rejet."}
            )
        attrs["motif"] = motif
        return attrs


TYPES_SIGNALABLES = ("annonce", "utilisateur", "avis")


@extend_schema_serializer(component_name="SignalementRequest")
class SignalementCreationSerializer(serializers.Serializer):
    """Signalement envoyé par un utilisateur."""

    type = serializers.ChoiceField(choices=TYPES_SIGNALABLES)
    cible_id = serializers.IntegerField(min_value=1)
    motif = serializers.CharField(min_length=3, max_length=150)
    description = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, allow_null=True
    )


@extend_schema_serializer(component_name="Signalement")
class SignalementSerializer(serializers.Serializer):
    """Signalement tel que le voient son auteur et la modération."""

    id = serializers.IntegerField()
    type = serializers.CharField()
    cible_id = serializers.IntegerField()
    motif = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    statut = serializers.CharField()
    created_at = serializers.DateTimeField()
    traite_at = serializers.DateTimeField(allow_null=True)


@extend_schema_serializer(component_name="TraitementSignalementRequest")
class TraitementSignalementSerializer(serializers.Serializer):
    """Décision du modérateur sur un signalement."""

    action = serializers.ChoiceField(choices=("masquer", "suspendre", "classer"))
    motif = serializers.CharField(min_length=3, max_length=1000)
