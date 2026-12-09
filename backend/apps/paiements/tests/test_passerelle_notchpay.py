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


# --- Séquestre (B2) : reversements et remboursements --------------------------


def ligne(**champs):
    """Ligne de séquestre factice transmise à la passerelle."""
    valeurs = {
        "reference": "REV-42-abc",
        "commande_id": 42,
        "montant": 14250,
        "operateur": "mtn",
        "telephone": "+237670000000",
        "nom_beneficiaire": "Jean Vendeur",
        "motif": "Vente ALIMMA n°42",
        "tentative_paiement": SimpleNamespace(reference="ALM-42-xyz"),
    }
    valeurs.update(champs)
    return SimpleNamespace(**valeurs)


def test_reversement_cree_le_beneficiaire_puis_le_transfert(notchpay):
    """Deux appels avec la clé privée ; notre référence est transmise."""
    reponses = [
        {"beneficiary": {"id": "ben_1"}},
        {"transfer": {"reference": "po.123", "status": "sent"}},
    ]
    with mock.patch.object(PasserelleNotchPay, "_requete", side_effect=reponses) as appel:
        resultat = notchpay.initier_reversement(ligne())

    assert resultat.statut == "en_attente"
    assert resultat.reference_externe == "po.123"
    beneficiaire, transfert = appel.call_args_list
    assert beneficiaire.args[:2] == ("POST", "/beneficiaries")
    assert beneficiaire.args[2]["account_number"] == "237670000000"
    assert beneficiaire.kwargs == {"cle_privee": True}
    assert transfert.args[:2] == ("POST", "/transfers")
    assert transfert.args[2]["amount"] == 14250
    assert transfert.args[2]["beneficiary"] == "ben_1"
    assert transfert.args[2]["reference"] == "REV-42-abc"
    assert transfert.kwargs == {"cle_privee": True}


def test_reversement_operateur_inconnu_ou_beneficiaire_absent(notchpay):
    """Échecs certains : rien n'est parti, un nouvel essai est possible."""
    with pytest.raises(ErreurPasserelle) as exc:
        notchpay.initier_reversement(ligne(operateur="wave"))
    assert not exc.value.incertaine

    with mock.patch.object(PasserelleNotchPay, "_requete", return_value={}):
        with pytest.raises(ErreurPasserelle) as exc:
            notchpay.initier_reversement(ligne())
    assert not exc.value.incertaine


def test_reversement_sans_reference_est_incertain(notchpay):
    """Transfert accepté mais sans identifiant : on ne sait pas s'il est parti."""
    reponses = [{"beneficiary": {"id": "ben_1"}}, {"transfer": {}}]
    with mock.patch.object(PasserelleNotchPay, "_requete", side_effect=reponses):
        with pytest.raises(ErreurPasserelle) as exc:
            notchpay.initier_reversement(ligne())
    assert exc.value.incertaine


@pytest.mark.parametrize(
    "statut, attendu",
    [("complete", "effectue"), ("failed", "echoue"), ("reversed", "echoue"),
     ("processing", "en_attente"), ("inconnu", "en_attente")],
)
def test_verification_d_un_transfert(notchpay, statut, attendu):
    """Statuts Notch Pay d'un transfert ; enveloppe à la racine ou sous « data »."""
    reponse = {"data": {"transfer": {"status": statut}}}
    with mock.patch.object(PasserelleNotchPay, "_requete", return_value=reponse) as appel:
        assert notchpay.verifier_reversement("po.123").statut == attendu
    appel.assert_called_once_with("GET", "/transfers/po.123", cle_privee=True)


def test_verification_sans_transfert_ni_remboursement(notchpay):
    """Une réponse vide est une erreur, jamais un succès."""
    with mock.patch.object(PasserelleNotchPay, "_requete", return_value={}):
        with pytest.raises(ErreurPasserelle):
            notchpay.verifier_reversement("po.123")
        with pytest.raises(ErreurPasserelle):
            notchpay.verifier_remboursement("rf_1")


def test_remboursement_vise_le_paiement_d_origine(notchpay):
    """Le remboursement cite la référence de l'encaissement et le montant exact."""
    reponse = {"refund": {"id": "rf_1", "status": "pending"}}
    with mock.patch.object(PasserelleNotchPay, "_requete", return_value=reponse) as appel:
        resultat = notchpay.rembourser(ligne(montant=15000, motif=None))

    assert resultat.reference_externe == "rf_1"
    assert resultat.statut == "en_attente"
    methode, chemin, corps = appel.call_args.args
    assert (methode, chemin) == ("POST", "/refunds")
    assert corps == {"payment": "ALM-42-xyz", "amount": 15000, "reason": "Remboursement ALIMMA"}

    with mock.patch.object(PasserelleNotchPay, "_requete", return_value={"data": {}}):
        with pytest.raises(ErreurPasserelle) as exc:
            notchpay.rembourser(ligne())
    assert exc.value.incertaine

    reponse = {"refund": {"status": "complete"}}
    with mock.patch.object(PasserelleNotchPay, "_requete", return_value=reponse):
        assert notchpay.verifier_remboursement("rf_1").statut == "effectue"


def test_coupure_reseau_et_erreur_serveur_sont_incertaines(notchpay):
    """Sans réponse, ou avec une 5xx, l'envoi a peut-être eu lieu."""
    from urllib.error import HTTPError, URLError

    cible = "apps.paiements.passerelles.notchpay.urlopen"
    for erreur, incertaine in [
        (URLError("timeout"), True),
        (HTTPError("https://api.notchpay.co/transfers", 502, "Bad", {}, None), True),
        (HTTPError("https://api.notchpay.co/transfers", 422, "Bad", {}, None), False),
    ]:
        with mock.patch(cible, side_effect=erreur):
            with pytest.raises(ErreurPasserelle) as exc:
                notchpay.verifier_reversement("po.1")
        assert exc.value.incertaine is incertaine


def test_webhook_de_transfert_ou_de_remboursement(notchpay):
    """Transferts : clé « event » ; remboursements : identifiant dans data.id."""
    transfert = notchpay.lire_evenement(
        json.dumps({"event": "transfer.complete", "data": {"reference": "po.1"}}).encode()
    )
    assert (transfert.evenement, transfert.reference, transfert.identifiant) == (
        "transfer.complete", "po.1", "po.1"
    )
    remboursement = notchpay.lire_evenement(
        json.dumps({"type": "refund.failed", "data": {"id": "rf_1"}}).encode()
    )
    assert (remboursement.reference, remboursement.identifiant) == ("rf_1", "rf_1")
