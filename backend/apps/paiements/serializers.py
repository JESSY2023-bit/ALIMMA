"""Sérialiseurs des routes de paiement Mobile Money et de reversement vendeur."""
from datetime import timedelta

from django.conf import settings
from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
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


def masquer_numero(numero):
    """Ne montre que les 3 derniers chiffres d'un numéro (ex. ***789)."""
    return f"***{numero[-3:]}" if numero else None


@extend_schema_serializer(component_name="CompteReversement")
class CompteReversementSerializer(serializers.Serializer):
    """Compte Mobile Money du vendeur, numéro masqué.

    Le numéro complet n'est jamais renvoyé : une session volée ne suffit pas
    à le lire, et il n'est utile qu'à la passerelle.
    """

    operateur = serializers.CharField()
    numero_masque = serializers.SerializerMethodField()
    nom_titulaire = serializers.CharField()
    updated_at = serializers.DateTimeField()
    reversements_autorises_a_partir_de = serializers.SerializerMethodField(
        help_text="Après une modification, les versements attendent un délai de sécurité."
    )

    @extend_schema_field(serializers.CharField())
    def get_numero_masque(self, compte):
        return masquer_numero(compte.numero)

    @extend_schema_field(serializers.DateTimeField())
    def get_reversements_autorises_a_partir_de(self, compte):
        delai = timedelta(hours=settings.REVERSEMENT_DELAI_CHANGEMENT_COMPTE_HEURES)
        return serializers.DateTimeField().to_representation(compte.updated_at + delai)


@extend_schema_serializer(component_name="CompteReversementRequest")
class CompteReversementModificationSerializer(serializers.Serializer):
    """Nouveau compte de reversement, confirmé par le code reçu par SMS."""

    operateur = serializers.ChoiceField(choices=("mtn", "orange"))
    numero = serializers.CharField(max_length=20)
    nom_titulaire = serializers.CharField(min_length=2, max_length=120)
    code = serializers.RegexField(r"^\d{6}$", help_text="Code à 6 chiffres reçu par SMS.")

    def validate_numero(self, valeur):
        """Accepte 6XXXXXXXX ou +2376XXXXXXXX et renvoie toujours +237…"""
        try:
            return normaliser_telephone(valeur)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_nom_titulaire(self, valeur):
        """Nom tel qu'enregistré chez l'opérateur, sans espaces superflus."""
        return " ".join(valeur.split())


@extend_schema_serializer(component_name="Reversement")
class ReversementSerializer(serializers.Serializer):
    """Une ligne du relevé des versements d'un vendeur."""

    reference = serializers.CharField()
    commande_id = serializers.IntegerField()
    montant = serializers.IntegerField(help_text="Montant versé au vendeur, en FCFA.")
    statut = serializers.CharField(help_text="en_attente | effectue | echoue")
    operateur = serializers.CharField(allow_null=True)
    numero_masque = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField()
    traite_at = serializers.DateTimeField(allow_null=True)

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_numero_masque(self, mouvement):
        return masquer_numero(mouvement.telephone)
