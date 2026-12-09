"""Sérialiseurs des routes de paiement Mobile Money."""
from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from apps.accounts.utils import normaliser_telephone

from .passerelles.simulee import ISSUES


@extend_schema_serializer(component_name="PaiementInitRequest")
class PaiementInitSerializer(serializers.Serializer):
    """Numéro à débiter et opérateur choisi par l'acheteur."""

    telephone = serializers.CharField(max_length=20)
    operateur = serializers.ChoiceField(choices=("mtn", "orange"))

    def validate_telephone(self, valeur):
        """Accepte 6XXXXXXXX ou +2376XXXXXXXX et renvoie toujours +237…"""
        try:
            return normaliser_telephone(valeur)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


@extend_schema_serializer(component_name="PaiementStatut")
class PaiementStatutSerializer(serializers.Serializer):
    """État du paiement d'une commande, interrogé par le frontend toutes les 5 s.

    Le numéro débité n'est volontairement pas renvoyé : la réponse est aussi
    visible par le vendeur, qui n'a pas à connaître ce numéro.
    """

    commande_id = serializers.IntegerField()
    mode_paiement = serializers.CharField()
    statut = serializers.CharField(help_text="en_attente | paye | echoue | rembourse")
    montant = serializers.IntegerField()
    operateur = serializers.CharField(allow_null=True)
    reference = serializers.CharField(
        allow_null=True, help_text="Référence de la dernière tentative."
    )
    statut_tentative = serializers.CharField(
        allow_null=True, help_text="en_attente | payee | echouee | expiree"
    )
    expire_at = serializers.DateTimeField(allow_null=True)
    paye_at = serializers.DateTimeField(allow_null=True)


@extend_schema_serializer(component_name="PaiementSimulationRequest")
class PaiementSimulationSerializer(serializers.Serializer):
    """Issue à simuler pour un paiement de la passerelle simulée (dev uniquement)."""

    resultat = serializers.ChoiceField(choices=tuple(ISSUES))
    montant = serializers.IntegerField(
        required=False,
        min_value=0,
        help_text="Montant annoncé par la fausse passerelle (pour tester la fraude).",
    )


def statut_paiement(paiement):
    """Construit la réponse de suivi à partir du paiement et de sa dernière tentative."""
    derniere = paiement.tentatives.order_by("-created_at", "-id").first()
    return {
        "commande_id": paiement.commande_id,
        "mode_paiement": paiement.methode,
        "statut": paiement.statut,
        "montant": paiement.montant,
        "operateur": paiement.operateur,
        "reference": derniere.reference if derniere else None,
        "statut_tentative": derniere.statut if derniere else None,
        "expire_at": paiement.expire_at,
        "paye_at": paiement.paye_at,
    }
