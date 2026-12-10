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
