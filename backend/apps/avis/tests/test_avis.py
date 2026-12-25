"""Avis sur les vendeurs (B5) : conditions, doublon, moyenne, liste publique."""
from decimal import Decimal

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.avis.serializers import nom_public
from apps.avis.services import masquer_avis
from apps.paiements.tests.test_sequestre import (  # noqa: F401 (fixture)
    acteurs,
    commande_payee,
    headers,
    terminer,
)


@pytest.fixture
def client():
    return APIClient()


def noter(client, commande, note, commentaire="Très bon vendeur", acteur=None):
    return client.post(
        reverse("avis"),
        {"commande_id": commande.id, "note": note, "commentaire": commentaire},
        format="json",
        **headers(acteur or commande.acheteur),
    )


@pytest.mark.django_db
def test_avis_sur_commande_terminee_et_moyenne(client, acteurs):  # noqa: F811
    vendeur, _ = acteurs
    premiere = commande_payee(acteurs)
    terminer(premiere)
    seconde = commande_payee(acteurs, telephone="+237670000001")
    terminer(seconde)

    assert noter(client, premiere, 5).status_code == 201
    reponse = noter(client, seconde, 4)
    assert reponse.status_code == 201
    assert reponse.json()["auteur_nom"] == "Acheteur S."

    vendeur.refresh_from_db()
    assert vendeur.note_moyenne == Decimal("4.5")
    assert vendeur.nb_avis == 2


@pytest.mark.django_db
def test_avis_refuse_si_commande_non_terminee(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)

    reponse = noter(client, commande, 5)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "REVIEW_NOT_ALLOWED"


@pytest.mark.django_db
def test_doublon_refuse(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    terminer(commande)
    assert noter(client, commande, 5).status_code == 201

    reponse = noter(client, commande, 1)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "REVIEW_EXISTS"


@pytest.mark.django_db
def test_seul_l_acheteur_note(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    terminer(commande)

    # Le vendeur voit la commande mais ne peut pas se noter lui-même.
    assert noter(client, commande, 5, acteur=commande.vendeur).status_code == 403


@pytest.mark.django_db
def test_note_hors_bornes_refusee(client, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    terminer(commande)

    assert noter(client, commande, 6).status_code == 422
    assert noter(client, commande, 0).status_code == 422


@pytest.mark.django_db
def test_liste_publique_et_avis_masque(client, acteurs):  # noqa: F811
    vendeur, _ = acteurs
    commande = commande_payee(acteurs)
    terminer(commande)
    avis_id = noter(client, commande, 2).json()["id"]
    url = reverse("utilisateur-avis", args=[vendeur.id])

    page = client.get(url).json()
    assert page["count"] == 1
    assert page["results"][0]["id"] == avis_id

    from apps.avis.models import Avis

    masquer_avis(Avis.objects.get(pk=avis_id))
    assert client.get(url).json()["count"] == 0
    vendeur.refresh_from_db()
    assert vendeur.nb_avis == 0
    assert vendeur.note_moyenne == Decimal("0.0")


def test_nom_public():
    assert nom_public("Jean Paul Mbarga") == "Jean M."
    assert nom_public("Awa") == "Awa"
    assert nom_public("") == "Acheteur"
