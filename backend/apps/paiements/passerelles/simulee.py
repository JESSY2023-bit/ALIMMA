"""Passerelle simulée : paiements fictifs pour le développement et les tests.

Aucun appel réseau n'est fait. L'état de chaque paiement fictif est gardé dans
le cache Redis. Un développeur (ou un test) décide ensuite de l'issue via la
route /v1/dev/paiements/{reference}/simuler, qui envoie un vrai webhook signé :
le parcours testé est donc exactement celui de la production.
"""
import hashlib
import hmac
import json

from django.conf import settings
from django.core.cache import cache

from .base import ErreurPasserelle, EvenementRecu, PasserellePaiement, ResultatPaiement

# Les paiements fictifs restent consultables une journée, bien plus que le
# délai de paiement d'une commande.
DUREE_ETAT_SECONDES = 24 * 60 * 60
ENTETE_SIGNATURE = "X-Simulation-Signature"

# Traduction des issues simulées vers les événements et statuts ALIMMA.
ISSUES = {
    "succes": ("payment.complete", "payee"),
    "echec": ("payment.failed", "echouee"),
    "expiration": ("payment.expired", "expiree"),
}


def _cle(reference):
    """Clé de cache d'un paiement fictif."""
    return f"paiement-simule:{reference}"


def signer(corps):
    """Calcule la signature HMAC-SHA256 (hexadécimale) d'un corps de webhook."""
    return hmac.new(
        settings.PAIEMENT_SIMULATION_SECRET.encode("utf-8"), corps, hashlib.sha256
    ).hexdigest()


class PasserelleSimulee(PasserellePaiement):
    """Imite le comportement d'un agrégateur Mobile Money."""

    nom = "simulee"

    def initier_paiement(self, tentative):
        """Enregistre un paiement fictif « en attente » du montant demandé."""
        cache.set(
            _cle(tentative.reference),
            {"statut": "en_attente", "montant": tentative.montant, "devise": "XAF"},
            timeout=DUREE_ETAT_SECONDES,
        )
        return ResultatPaiement(
            reference=tentative.reference,
            statut="en_attente",
            montant=tentative.montant,
            devise="XAF",
            reference_externe=f"sim-{tentative.reference}",
        )

    def verifier_statut(self, reference):
        """Lit l'état fictif ; une référence inconnue est une erreur de passerelle."""
        etat = cache.get(_cle(reference))
        if etat is None:
            raise ErreurPasserelle("Paiement simulé inconnu ou expiré du cache.")
        return ResultatPaiement(
            reference=reference,
            statut=etat["statut"],
            montant=etat["montant"],
            devise=etat["devise"],
            reference_externe=f"sim-{reference}",
        )

    def simuler(self, reference, issue, montant=None):
        """Fixe l'issue d'un paiement fictif et retourne le webhook signé à envoyer.

        ``montant`` permet aux tests de simuler un agrégateur qui annoncerait un
        montant différent de celui demandé (tentative de fraude).
        """
        etat = cache.get(_cle(reference))
        if etat is None:
            raise ErreurPasserelle("Paiement simulé inconnu ou expiré du cache.")
        evenement, statut = ISSUES[issue]
        etat["statut"] = statut
        if montant is not None:
            etat["montant"] = montant
        cache.set(_cle(reference), etat, timeout=DUREE_ETAT_SECONDES)
        corps = json.dumps({"type": evenement, "data": {"reference": reference}}).encode()
        return corps, {ENTETE_SIGNATURE: signer(corps)}

    def verifier_signature(self, corps, entetes):
        """Compare en temps constant la signature reçue à celle attendue."""
        recue = entetes.get(ENTETE_SIGNATURE, "")
        return bool(recue) and hmac.compare_digest(recue, signer(corps))

    def lire_evenement(self, corps):
        """Lit le format {"type": …, "data": {"reference": …}}."""
        try:
            donnees = json.loads(corps)
            return EvenementRecu(
                reference=donnees["data"]["reference"], evenement=donnees["type"]
            )
        except (ValueError, KeyError, TypeError) as exc:
            raise ValueError("Corps de webhook simulé illisible.") from exc
