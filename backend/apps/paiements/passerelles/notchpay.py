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

Reversements vendeur (B2) : POST /beneficiaries puis POST /transfers ;
remboursements : POST /refunds. Ces opérations utilisent la clé privée.

Points non documentés ou contradictoires chez Notch Pay (à valider en
sandbox) : la forme exacte des webhooks (clé « type » ou « event »),
l'enveloppe des réponses (objet à la racine ou sous « data »), le format du
bénéficiaire, et l'absence de protection contre les doublons de transfert.
Le code accepte les variantes connues et ne fait jamais confiance au contenu
d'un webhook : l'état est toujours relu par un GET.
"""
import hashlib
import hmac
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings

from .base import (
    ErreurPasserelle,
    EvenementRecu,
    PasserellePaiement,
    ResultatOperation,
    ResultatPaiement,
)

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

# Vocabulaire Notch Pay des transferts et remboursements → statuts d'une
# ligne du séquestre. « reversed » : le transfert a été annulé par
# l'opérateur, l'argent est revenu sur le solde ALIMMA.
STATUTS_OPERATION = {
    "pending": "en_attente",
    "sent": "en_attente",
    "processing": "en_attente",
    "complete": "effectue",
    "failed": "echoue",
    "reversed": "echoue",
}

ENTETE_SIGNATURE = "X-Notch-Signature"
DELAI_RESEAU_SECONDES = 15


def _statut_operation(objet):
    """Traduit le statut Notch Pay d'un transfert ou d'un remboursement."""
    return STATUTS_OPERATION.get(str(objet.get("status", "")).lower(), "en_attente")


def _objet(reponse, nom):
    """Retourne ``reponse[nom]`` ou ``reponse["data"][nom]`` selon la forme reçue.

    La documentation Notch Pay montre les deux enveloppes selon les pages.
    """
    objet = reponse.get(nom)
    if not isinstance(objet, dict):
        donnees = reponse.get("data")
        objet = donnees.get(nom) if isinstance(donnees, dict) else None
    return objet if isinstance(objet, dict) else {}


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
            # Une erreur 4xx est un refus net (rien n'a été exécuté) ; une 5xx
            # laisse un doute sur ce que Notch Pay a fait de la demande.
            raise ErreurPasserelle(
                f"Notch Pay a répondu {exc.code} sur {chemin}.", incertaine=exc.code >= 500
            ) from exc
        except (URLError, TimeoutError) as exc:
            # Pas de réponse : la demande a peut-être été exécutée quand même.
            raise ErreurPasserelle(
                f"Notch Pay est injoignable ({chemin}).", incertaine=True
            ) from exc
        except ValueError as exc:
            # Réponse reçue mais illisible : la demande est arrivée, l'issue est inconnue.
            raise ErreurPasserelle(
                f"Réponse illisible de Notch Pay ({chemin}).", incertaine=True
            ) from exc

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

    def initier_reversement(self, mouvement):
        """Verse la part du vendeur sur son compte Mobile Money.

        Deux appels, avec la clé privée : création du bénéficiaire, puis
        transfert. Notch Pay ne documente aucune protection contre les
        doublons : c'est ALIMMA qui garantit qu'une ligne n'est envoyée
        qu'une fois (voir ``sequestre.executer_mouvement``).
        """
        canal = CANAUX.get(mouvement.operateur)
        if canal is None:
            raise ErreurPasserelle(f"Opérateur non pris en charge : {mouvement.operateur}.")
        beneficiaire = _objet(
            self._requete(
                "POST",
                "/beneficiaries",
                {
                    "channel": canal,
                    "name": mouvement.nom_beneficiaire,
                    # Numéro sans le « + » (format attendu : 2376XXXXXXXX).
                    "account_number": mouvement.telephone.lstrip("+"),
                    "phone": mouvement.telephone,
                    "country": "CM",
                    "reference": f"{mouvement.reference}-B",
                },
                cle_privee=True,
            ),
            "beneficiary",
        )
        if not beneficiaire.get("id"):
            raise ErreurPasserelle("Notch Pay n'a pas créé le bénéficiaire.")
        # Après ce point, une coupure réseau laisse un doute : le transfert a
        # pu partir. _requete marque alors l'erreur « incertaine ».
        transfert = _objet(
            self._requete(
                "POST",
                "/transfers",
                {
                    "amount": mouvement.montant,
                    "currency": "XAF",
                    "description": f"Vente ALIMMA n°{mouvement.commande_id}",
                    "beneficiary": beneficiaire["id"],
                    "channel": canal,
                    "reference": mouvement.reference,
                },
                cle_privee=True,
            ),
            "transfer",
        )
        if not transfert.get("reference"):
            raise ErreurPasserelle("Réponse de transfert sans référence.", incertaine=True)
        return ResultatOperation(
            statut=_statut_operation(transfert), reference_externe=transfert["reference"]
        )

    def verifier_reversement(self, reference_externe):
        """Relit un transfert (« po.… ») chez Notch Pay."""
        transfert = _objet(
            self._requete("GET", f"/transfers/{reference_externe}", cle_privee=True),
            "transfer",
        )
        if not transfert:
            raise ErreurPasserelle("Réponse Notch Pay sans transfert.")
        return ResultatOperation(
            statut=_statut_operation(transfert), reference_externe=reference_externe
        )

    def rembourser(self, mouvement):
        """Rend à l'acheteur tout ou partie d'un paiement encaissé."""
        remboursement = _objet(
            self._requete(
                "POST",
                "/refunds",
                {
                    "payment": mouvement.tentative_paiement.reference,
                    "amount": mouvement.montant,
                    "reason": (mouvement.motif or "Remboursement ALIMMA")[:200],
                },
                cle_privee=True,
            ),
            "refund",
        )
        if not remboursement.get("id"):
            raise ErreurPasserelle(
                "Réponse de remboursement sans identifiant.", incertaine=True
            )
        return ResultatOperation(
            statut=_statut_operation(remboursement), reference_externe=remboursement["id"]
        )

    def verifier_remboursement(self, reference_externe):
        """Relit un remboursement chez Notch Pay."""
        remboursement = _objet(
            self._requete("GET", f"/refunds/{reference_externe}", cle_privee=True), "refund"
        )
        if not remboursement:
            raise ErreurPasserelle("Réponse Notch Pay sans remboursement.")
        return ResultatOperation(
            statut=_statut_operation(remboursement), reference_externe=reference_externe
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
            # Selon les pages de la doc, le nom de l'événement est dans
            # « type » (paiements, remboursements) ou « event » (transferts).
            evenement = str(donnees.get("type") or donnees["event"])
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise ValueError("Webhook Notch Pay illisible.") from exc
        objet = donnees.get("data") or {}
        if not isinstance(objet, dict):
            objet = {}
        if evenement.startswith(("transfer.", "refund.")):
            # Transfert : data.reference est l'identifiant Notch Pay « po.… » ;
            # remboursement : data.id. On garde les deux pour retrouver la ligne.
            return EvenementRecu(
                reference=objet.get("reference") or objet.get("id"),
                evenement=evenement,
                identifiant=objet.get("id") or objet.get("reference"),
            )
        transaction = objet.get("transaction")
        reference = (
            objet.get("reference")
            or objet.get("merchant_reference")
            or (transaction.get("reference") if isinstance(transaction, dict) else None)
        )
        return EvenementRecu(reference=reference, evenement=evenement)
