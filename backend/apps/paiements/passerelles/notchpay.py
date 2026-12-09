"""Passerelle Notch Pay : encaissement MTN MoMo et Orange Money au Cameroun.

Tout ce qui est propre à Notch Pay est isolé dans ce fichier. Référence :
https://developer.notchpay.co (pages « Initialize a payment », « Process a
payment », « Retrieve a payment » et « Webhooks / Verify »).

Parcours d'un paiement :
1. POST /payments          → crée le paiement chez Notch Pay avec notre référence ;
2. POST /payments/{ref}    → déclenche l'invite USSD sur le téléphone (canal
                              cm.mtn ou cm.orange) ;
3. l'acheteur valide avec son code secret ;
4. Notch Pay envoie un webhook signé ; on revérifie alors l'état réel avec
   GET /payments/{ref} avant de confirmer la commande.

Points non documentés par Notch Pay (à surveiller en sandbox) : la forme
exacte du corps des webhooks de paiement et le type du champ « transaction »
(chaîne ou objet). Le code accepte les deux et ne fait jamais confiance au
contenu du webhook : seul GET /payments/{ref} fait foi.
"""
import hashlib
import hmac
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings

from .base import ErreurPasserelle, EvenementRecu, PasserellePaiement, ResultatPaiement

logger = logging.getLogger(__name__)

# Canaux Notch Pay des deux opérateurs Mobile Money proposés par ALIMMA.
CANAUX = {"mtn": "cm.mtn", "orange": "cm.orange"}

# Vocabulaire Notch Pay → statuts d'une tentative ALIMMA. Un statut inconnu
# est traité comme « en attente » : on ne confirme jamais par défaut.
STATUTS = {
    "pending": "en_attente",
    "processing": "en_attente",
    "complete": "payee",
    "failed": "echouee",
    "canceled": "echouee",
    "cancelled": "echouee",
    "expired": "expiree",
}

ENTETE_SIGNATURE = "X-Notch-Signature"
DELAI_RESEAU_SECONDES = 15


def _transaction(reponse):
    """Retourne l'objet « transaction » d'une réponse, quelle que soit sa forme."""
    transaction = reponse.get("transaction") or reponse.get("payment") or {}
    if isinstance(transaction, str):
        # Certaines réponses ne renvoient que l'identifiant de la transaction.
        return {"id": transaction}
    return transaction


class PasserelleNotchPay(PasserellePaiement):
    """Client HTTP minimal de l'API Notch Pay (bibliothèque standard uniquement)."""

    nom = "notchpay"

    def _requete(self, methode, chemin, corps=None, cle_privee=False):
        """Appelle l'API et retourne le JSON décodé.

        La clé publique va dans ``Authorization`` (sans préfixe « Bearer »,
        comme l'exige Notch Pay) ; la clé privée, dans ``X-Grant``, n'est
        envoyée que pour les opérations sensibles. Aucune des deux n'est
        jamais écrite dans les logs.
        """
        if not settings.NOTCHPAY_PUBLIC_KEY:
            raise ErreurPasserelle("NOTCHPAY_PUBLIC_KEY n'est pas configurée.")
        entetes = {
            "Authorization": settings.NOTCHPAY_PUBLIC_KEY,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        if cle_privee:
            entetes["X-Grant"] = settings.NOTCHPAY_PRIVATE_KEY
        donnees = json.dumps(corps).encode("utf-8") if corps is not None else None
        requete = Request(
            f"{settings.NOTCHPAY_API_URL}{chemin}",
            data=donnees,
            headers=entetes,
            method=methode,
        )
        try:
            with urlopen(requete, timeout=DELAI_RESEAU_SECONDES) as reponse:
                return json.loads(reponse.read() or b"{}")
        except HTTPError as exc:
            # Le code HTTP suffit au diagnostic ; le corps peut contenir des
            # données de l'acheteur et n'est donc pas journalisé.
            raise ErreurPasserelle(f"Notch Pay a répondu {exc.code} sur {chemin}.") from exc
        except (URLError, TimeoutError, ValueError) as exc:
            raise ErreurPasserelle(f"Notch Pay est injoignable ({chemin}).") from exc

    def initier_paiement(self, tentative):
        """Crée le paiement puis déclenche l'invite USSD sur le téléphone."""
        canal = CANAUX.get(tentative.operateur)
        if canal is None:
            raise ErreurPasserelle(f"Opérateur non pris en charge : {tentative.operateur}.")

        # Étape 1 : création du paiement. Le montant est en FCFA entiers, et
        # « reference » est notre propre référence, réutilisée par la suite.
        creation = self._requete(
            "POST",
            "/payments",
            {
                "amount": tentative.montant,
                "currency": "XAF",
                "phone": tentative.telephone,
                "reference": tentative.reference,
                "description": f"Commande ALIMMA n°{tentative.paiement.commande_id}",
            },
        )
        # Étape 2 : envoi de la demande de validation au téléphone de l'acheteur.
        traitement = self._requete(
            "POST",
            f"/payments/{tentative.reference}",
            {"channel": canal, "data": {"phone": tentative.telephone, "country": "CM"}},
        )
        transaction = _transaction(traitement) or _transaction(creation)
        return ResultatPaiement(
            reference=tentative.reference,
            statut=STATUTS.get(str(transaction.get("status", "")).lower(), "en_attente"),
            montant=tentative.montant,
            devise="XAF",
            reference_externe=transaction.get("id"),
        )

    def verifier_statut(self, reference):
        """Lit l'état réel du paiement chez Notch Pay (source de vérité)."""
        transaction = _transaction(self._requete("GET", f"/payments/{reference}"))
        if not transaction:
            raise ErreurPasserelle("Réponse Notch Pay sans transaction.")
        montant = transaction.get("amount")
        return ResultatPaiement(
            reference=reference,
            statut=STATUTS.get(str(transaction.get("status", "")).lower(), "en_attente"),
            # Notch Pay peut renvoyer « 5000 » ou « 5000.0 » : on compare des entiers.
            montant=int(float(montant)) if montant is not None else None,
            devise=transaction.get("currency"),
            reference_externe=transaction.get("id"),
        )

    def verifier_signature(self, corps, entetes):
        """Vérifie le HMAC-SHA256 hexadécimal du corps brut avec la « Hash Key ».

        Sans clé configurée, tout webhook est refusé : mieux vaut perdre une
        notification (le statut sera relu par interrogation) que d'accepter un
        webhook non authentifié.
        """
        secret = settings.NOTCHPAY_WEBHOOK_SECRET
        recue = entetes.get(ENTETE_SIGNATURE, "")
        if not secret or not recue:
            return False
        attendue = hmac.new(secret.encode("utf-8"), corps, hashlib.sha256).hexdigest()
        return hmac.compare_digest(recue, attendue)

    def lire_evenement(self, corps):
        """Extrait le type d'événement et notre référence du webhook Notch Pay."""
        try:
            donnees = json.loads(corps)
            evenement = str(donnees["type"])
        except (ValueError, KeyError, TypeError) as exc:
            raise ValueError("Webhook Notch Pay illisible.") from exc
        objet = donnees.get("data") or {}
        if not isinstance(objet, dict):
            objet = {}
        transaction = objet.get("transaction")
        reference = (
            objet.get("reference")
            or objet.get("merchant_reference")
            or (transaction.get("reference") if isinstance(transaction, dict) else None)
        )
        return EvenementRecu(reference=reference, evenement=evenement)
