"""Tests unitaires de la passerelle Notch Pay, sans aucun appel réseau."""
import hashlib
import hmac
import json
from types import SimpleNamespace
from unittest import mock

import pytest

from apps.paiements.passerelles import ErreurPasserelle
from apps.paiements.passerelles.notchpay import PasserelleNotchPay


@pytest.fixture
def notchpay(settings):
    """Passerelle configurée avec des clés de test factices."""
    settings.NOTCHPAY_PUBLIC_KEY = "pk_test_factice"
    settings.NOTCHPAY_PRIVATE_KEY = "privee_factice"
    settings.NOTCHPAY_WEBHOOK_SECRET = "hsk_test_factice"
    return PasserelleNotchPay()


def test_signature_valide_et_invalide(notchpay):
    """HMAC-SHA256 hexadécimal du corps brut avec la Hash Key."""
    corps = b'{"type":"payment.complete","data":{"reference":"ALM-1-abc"}}'
    bonne = hmac.new(b"hsk_test_factice", corps, hashlib.sha256).hexdigest()

    assert notchpay.verifier_signature(corps, {"X-Notch-Signature": bonne})
    assert not notchpay.verifier_signature(corps, {"X-Notch-Signature": "0" * 64})
    assert not notchpay.verifier_signature(corps + b" ", {"X-Notch-Signature": bonne})
    assert not notchpay.verifier_signature(corps, {})


def test_sans_cle_de_hachage_tout_webhook_est_refuse(notchpay, settings):
    """Une configuration incomplète ne doit jamais accepter de webhook."""
    settings.NOTCHPAY_WEBHOOK_SECRET = ""
    corps = b"{}"
    signature = hmac.new(b"", corps, hashlib.sha256).hexdigest()

    assert not notchpay.verifier_signature(corps, {"X-Notch-Signature": signature})


@pytest.mark.parametrize(
    "data",
    [
        {"reference": "ALM-1-abc"},
        {"merchant_reference": "ALM-1-abc"},
        {"transaction": {"reference": "ALM-1-abc"}},
    ],
)
def test_lecture_des_formes_possibles_de_webhook(notchpay, data):
    """La forme du corps n'est pas documentée : les variantes connues sont lues."""
    corps = json.dumps({"type": "payment.complete", "data": data}).encode()

    evenement = notchpay.lire_evenement(corps)

    assert evenement.reference == "ALM-1-abc"
    assert evenement.evenement == "payment.complete"


def test_webhook_illisible(notchpay):
    """Un corps non JSON lève ValueError."""
    with pytest.raises(ValueError):
        notchpay.lire_evenement(b"pas du json")


@pytest.mark.parametrize(
    ("statut_notchpay", "attendu"),
    [
        ("complete", "payee"),
        ("failed", "echouee"),
        ("canceled", "echouee"),
        ("expired", "expiree"),
        ("processing", "en_attente"),
        ("statut_inconnu", "en_attente"),
    ],
)
def test_traduction_des_statuts(notchpay, statut_notchpay, attendu):
    """Un statut inconnu n'est jamais interprété comme un paiement réussi."""
    reponse = {
        "transaction": {
            "id": "trx_1", "status": statut_notchpay, "amount": "15000.0", "currency": "XAF",
        }
    }
    with mock.patch.object(PasserelleNotchPay, "_requete", return_value=reponse):
        resultat = notchpay.verifier_statut("ALM-1-abc")

    assert resultat.statut == attendu
    assert resultat.montant == 15000
    assert resultat.reference_externe == "trx_1"


def test_initiation_appelle_creation_puis_traitement(notchpay):
    """Création du paiement puis envoi de l'invite USSD sur le bon canal."""
    tentative = SimpleNamespace(
        reference="ALM-7-abc", montant=15000, telephone="+237670000000",
        operateur="orange", paiement=SimpleNamespace(commande_id=7),
    )
    reponses = [
        {"transaction": "trx_7"},
        {"transaction": {"id": "trx_7", "status": "processing"}},
    ]
    with mock.patch.object(PasserelleNotchPay, "_requete", side_effect=reponses) as appel:
        resultat = notchpay.initier_paiement(tentative)

    creation, traitement = appel.call_args_list
    assert creation.args[:2] == ("POST", "/payments")
    assert creation.args[2]["amount"] == 15000
    assert creation.args[2]["currency"] == "XAF"
    assert creation.args[2]["reference"] == "ALM-7-abc"
    assert traitement.args[:2] == ("POST", "/payments/ALM-7-abc")
    assert traitement.args[2]["channel"] == "cm.orange"
    assert resultat.statut == "en_attente"
    assert resultat.reference_externe == "trx_7"


def test_cle_publique_absente(settings):
    """Sans clé publique, aucune requête ne part."""
    settings.NOTCHPAY_PUBLIC_KEY = ""
    with pytest.raises(ErreurPasserelle):
        PasserelleNotchPay().verifier_statut("ALM-1-abc")


def test_erreur_http_traduite_sans_fuite(notchpay):
    """Une erreur HTTP devient ErreurPasserelle sans exposer les clés."""
    from urllib.error import HTTPError

    erreur = HTTPError("https://api.notchpay.co/payments/x", 401, "Unauthorized", {}, None)
    with mock.patch("apps.paiements.passerelles.notchpay.urlopen", side_effect=erreur):
        with pytest.raises(ErreurPasserelle) as exc:
            notchpay.verifier_statut("x")

    assert "pk_test_factice" not in str(exc.value)
    assert "401" in str(exc.value)
