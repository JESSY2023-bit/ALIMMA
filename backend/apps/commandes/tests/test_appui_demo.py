"""D1 : résumé de l'annonce dans la commande et paramètres publics."""
import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.commandes.models import ParametreSite
from apps.paiements.tests.test_sequestre import (  # noqa: F401 (fixture)
    acteurs,
    commande_payee,
    headers,
)


@pytest.mark.django_db
def test_commande_porte_titre_et_vignette_de_l_annonce(acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    commande.annonce.images.create(url="https://exemple.test/a.webp",
                                   url_vignette="https://exemple.test/a-v.webp", ordre=0)
    client = APIClient()

    detail = client.get(
        reverse("commande-detail", args=[commande.id]), **headers(commande.acheteur)
    ).json()
    liste = client.get(reverse("commandes"), **headers(commande.acheteur)).json()

    assert detail["annonce_titre"] == "Sac"
    assert detail["vendeur_nom"] == "Vendeur séquestre"
    assert detail["annonce_vignette"] == "https://exemple.test/a-v.webp"
    lignes = liste["results"] if isinstance(liste, dict) else liste
    assert lignes[0]["annonce_vignette"] == "https://exemple.test/a-v.webp"


@pytest.mark.django_db
def test_commande_sans_image(acteurs):  # noqa: F811
    commande = commande_payee(acteurs)

    detail = APIClient().get(
        reverse("commande-detail", args=[commande.id]), **headers(commande.acheteur)
    ).json()

    assert detail["annonce_vignette"] is None


@pytest.mark.django_db
def test_parametres_publics_sans_connexion():
    ParametreSite.objects.create(cle="frais_livraison_defaut", valeur="1500")

    corps = APIClient().get(reverse("parametres-publics")).json()

    assert corps["frais_livraison_fcfa"] == 1500
    assert corps["delai_confirmation_heures"] == 72
    assert corps["delai_reponse_litige_heures"] == 48
    assert corps["mode_demo"] is False


@pytest.mark.django_db
def test_code_otp_demo_seulement_avec_sms_simules(settings):
    """OTP_CODE_DEMO : code fixe et exposé en démo, ignoré avec de vrais SMS."""
    from apps.accounts.models import Utilisateur
    from apps.accounts.services import OtpService

    utilisateur = Utilisateur.objects.create_user(
        nom="Démo OTP", telephone="+237670000995", password="mot-de-passe-solide"
    )
    assert APIClient().get(reverse("parametres-publics")).json()["otp_code_demo"] is None

    settings.OTP_CODE_DEMO = "000000"
    settings.SMS_PROVIDER = "console"
    OtpService.envoyer(utilisateur, OtpService.INSCRIPTION)
    assert OtpService.verifier(utilisateur.telephone, "000000", OtpService.INSCRIPTION)
    corps = APIClient().get(reverse("parametres-publics")).json()
    assert corps["otp_code_demo"] == "000000"

    # Double contrôle : même si le réglage traîne, de vrais SMS l'ignorent.
    settings.SMS_PROVIDER = "http"
    assert APIClient().get(reverse("parametres-publics")).json()["otp_code_demo"] is None


@pytest.mark.django_db
def test_liens_legaux_publics():
    assert APIClient().get(reverse("parametres-publics")).json()["cgu_url"] is None
    ParametreSite.objects.create(cle="cgu_url", valeur="https://alimma.cm/cgu")

    corps = APIClient().get(reverse("parametres-publics")).json()

    assert corps["cgu_url"] == "https://alimma.cm/cgu"
    assert corps["mentions_legales_url"] is None


@pytest.mark.django_db
def test_commande_indique_si_l_avis_est_laisse(acteurs):  # noqa: F811
    from apps.avis.services import laisser_avis
    from apps.paiements.tests.test_sequestre import terminer

    commande = commande_payee(acteurs)
    terminer(commande)
    url = reverse("commande-detail", args=[commande.id])
    client = APIClient()
    assert client.get(url, **headers(commande.acheteur)).json()["avis_laisse"] is False

    commande.refresh_from_db()
    laisser_avis(commande=commande, acheteur=commande.acheteur, note=5)

    assert client.get(url, **headers(commande.acheteur)).json()["avis_laisse"] is True
    liste = client.get(reverse("commandes"), **headers(commande.acheteur)).json()
    lignes = liste["results"] if isinstance(liste, dict) else liste
    assert lignes[0]["avis_laisse"] is True
