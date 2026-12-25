"""Remise de l'article avec le code à 4 chiffres de l'acheteur (complément A4)."""
import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from apps.commandes.models import Commande
from apps.paiements.tests.test_sequestre import (  # noqa: F401 (fixture)
    acteurs,
    commande_payee,
    headers,
)

Statut = Commande.Statut


@pytest.fixture
def client():
    cache.clear()
    return APIClient()


def accepter(client, commande):
    reponse = client.post(
        reverse("commande-accepter", args=[commande.id]), format="json",
        **headers(commande.vendeur),
    )
    assert reponse.status_code == 200
    return reponse


def remettre(client, commande, code, acteur=None):
    return client.post(
        reverse("commande-remettre", args=[commande.id]),
        {"code_remise": code},
        format="json",
        **headers(acteur or commande.vendeur),
    )


def detail(client, commande, acteur):
    return client.get(reverse("commande-detail", args=[commande.id]), **headers(acteur)).json()


@pytest.mark.django_db
def test_code_visible_du_seul_acheteur_et_remise(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    accepter(client, commande)

    code = detail(client, commande, commande.acheteur)["code_remise"]
    assert code is not None and len(code) == 4 and code.isdigit()
    assert detail(client, commande, commande.vendeur)["code_remise"] is None

    reponse = remettre(client, commande, code)

    assert reponse.status_code == 200, reponse.json()
    assert reponse.json()["statut"] == Statut.LIVREE
    commande.refresh_from_db()
    assert commande.code_remise is None


@pytest.mark.django_db
def test_code_faux_refuse_puis_blocage(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    accepter(client, commande)
    commande.refresh_from_db()
    faux = "0000" if commande.code_remise != "0000" else "1111"

    for _ in range(5):
        reponse = remettre(client, commande, faux)
        assert reponse.status_code == 422
        assert "code_remise" in reponse.json()["details"]

    # Après 5 essais, même le bon code est refusé un moment.
    reponse = remettre(client, commande, commande.code_remise)
    assert reponse.status_code == 409
    assert reponse.json()["code"] == "HANDOVER_LOCKED"


@pytest.mark.django_db
def test_seul_le_vendeur_remet_et_seulement_apres_acceptation(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    # Pas encore acceptée : aucun code, transition impossible.
    assert remettre(client, commande, "1234").status_code == 409

    accepter(client, commande)
    commande.refresh_from_db()
    reponse = remettre(client, commande, commande.code_remise, acteur=commande.acheteur)
    assert reponse.status_code == 409
    assert reponse.json()["code"] == "INVALID_TRANSITION"


@pytest.mark.django_db
def test_format_du_code(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    accepter(client, commande)

    assert remettre(client, commande, "12a4").status_code == 422
    assert remettre(client, commande, "12345").status_code == 422
