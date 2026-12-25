"""Profil public d'un vendeur : annonces, abonnés et suivi (D-015)."""
import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Abonnement, Utilisateur
from apps.catalogue.models import Annonce, Categorie


def headers(utilisateur):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


@pytest.fixture
def scene(db):
    vendeur = Utilisateur.objects.create_user(
        nom="Awa", telephone="+237670000950", password="mot-de-passe-solide"
    )
    autre = Utilisateur.objects.create_user(
        nom="Autre", telephone="+237670000951", password="mot-de-passe-solide"
    )
    visiteur = Utilisateur.objects.create_user(
        nom="Paul", telephone="+237670000952", password="mot-de-passe-solide"
    )
    categorie = Categorie.objects.create(nom="Profil", slug="profil")

    def annonce(vendeur_, titre, statut=Annonce.Statut.ACTIVE):
        return Annonce.objects.create(
            vendeur=vendeur_, categorie=categorie, titre=titre, description="Bon état",
            prix="1000.00", ville="Douala", statut=statut,
        )

    annonce(vendeur, "Sac")
    annonce(vendeur, "Robe")
    annonce(vendeur, "Vendue", Annonce.Statut.VENDUE)
    annonce(autre, "Chez l'autre")
    return vendeur, visiteur


def test_annonces_d_un_vendeur(scene):
    vendeur, _ = scene
    corps = APIClient().get(reverse("annonces"), {"vendeur_id": vendeur.id}).json()

    assert sorted(a["titre"] for a in corps["data"]) == ["Robe", "Sac"]
    mauvais = APIClient().get(reverse("annonces"), {"vendeur_id": "abc"})
    assert mauvais.status_code == 422


def test_suivre_puis_ne_plus_suivre(scene):
    vendeur, visiteur = scene
    client = APIClient()
    profil = reverse("profil-public", args=[vendeur.id])

    anonyme = client.get(profil).json()
    assert anonyme["nb_annonces_actives"] == 2
    assert anonyme["nb_abonnes"] == 0
    assert anonyme["est_suivi"] is None
    assert client.get(profil, **headers(visiteur)).json()["est_suivi"] is False

    for _ in range(2):  # idempotent
        assert client.post(reverse("follow", args=[vendeur.id]),
                           **headers(visiteur)).status_code == 204
    suivi = client.get(profil, **headers(visiteur)).json()
    assert suivi["est_suivi"] is True and suivi["nb_abonnes"] == 1

    for _ in range(2):
        assert client.delete(reverse("follow", args=[vendeur.id]),
                             **headers(visiteur)).status_code == 204
    assert not Abonnement.objects.exists()


def test_regles_du_suivi(scene):
    vendeur, visiteur = scene
    client = APIClient()
    assert client.post(reverse("follow", args=[vendeur.id])).status_code == 401
    # Soi-même : refusé.
    assert client.post(reverse("follow", args=[vendeur.id]),
                       **headers(vendeur)).status_code == 422
    # Un compte sans annonce n'a pas de profil public : invisible.
    assert client.post(reverse("follow", args=[visiteur.id]),
                       **headers(vendeur)).status_code == 404
