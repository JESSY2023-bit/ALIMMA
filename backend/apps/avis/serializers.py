"""Sérialiseurs des avis."""
from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from .models import Avis


@extend_schema_serializer(component_name="AvisRequest")
class AvisCreationSerializer(serializers.Serializer):
    """Avis envoyé par l'acheteur."""

    commande_id = serializers.IntegerField(min_value=1)
    note = serializers.IntegerField(min_value=1, max_value=5)
    commentaire = serializers.CharField(
        max_length=500, required=False, allow_blank=True, allow_null=True
    )


def nom_public(nom):
    """« Jean Dupont » → « Jean D. » : un avis public ne donne pas le nom complet."""
    morceaux = (nom or "").split()
    if not morceaux:
        return "Acheteur"
    if len(morceaux) == 1:
        return morceaux[0]
    return f"{morceaux[0]} {morceaux[-1][0].upper()}."


@extend_schema_serializer(component_name="Avis")
class AvisSerializer(serializers.ModelSerializer):
    """Avis tel qu'il est affiché publiquement."""

    vendeur_id = serializers.IntegerField(read_only=True)
    auteur_nom = serializers.SerializerMethodField()

    class Meta:
        model = Avis
        fields = ("id", "vendeur_id", "note", "commentaire", "auteur_nom", "created_at")

    @extend_schema_field(serializers.CharField())
    def get_auteur_nom(self, avis):
        return nom_public(avis.auteur.nom)
