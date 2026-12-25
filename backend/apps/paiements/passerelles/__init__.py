"""Choix de la passerelle de paiement selon la configuration."""
from django.conf import settings

from .base import (
    ErreurPasserelle,
    EvenementRecu,
    PasserellePaiement,
    ResultatOperation,
    ResultatPaiement,
)
from .notchpay import PasserelleNotchPay
from .simulee import PasserelleSimulee

__all__ = [
    "ErreurPasserelle",
    "EvenementRecu",
    "PasserellePaiement",
    "ResultatOperation",
    "ResultatPaiement",
    "obtenir_passerelle",
    "passerelle_active",
]

PASSERELLES = {
    PasserelleNotchPay.nom: PasserelleNotchPay,
    PasserelleSimulee.nom: PasserelleSimulee,
}


def passerelle_active():
    """Passerelle utilisée pour les nouveaux paiements (``PAIEMENT_PASSERELLE``)."""
    return PASSERELLES[settings.PAIEMENT_PASSERELLE]()


def obtenir_passerelle(nom):
    """Retourne la passerelle autorisée à envoyer un webhook, sinon None.

    Seule la passerelle configurée est acceptée. La passerelle simulée l'est
    aussi quand la simulation est active (développement) : en production,
    personne ne peut donc envoyer un faux webhook « simulee ».
    """
    autorisees = {settings.PAIEMENT_PASSERELLE}
    if settings.PAIEMENT_SIMULATION_ACTIVE:
        autorisees.add(PasserelleSimulee.nom)
    if nom not in autorisees or nom not in PASSERELLES:
        return None
    return PASSERELLES[nom]()
