"""Favoris (D3) : ajout idempotent, liste des annonces en vente, retrait."""
import pytest
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.catalogue.models import Annonce, Categorie, Favori


def headers(utilisateur):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


@pytest.fixture
def scene(db):
    vendeur = Utilisateur.objects.create_user(
        nom="Vendeur", telephone="+237670000990", password="mot-de-passe-solide"
    )
    acheteur = Utilisateur.objects.create_user(
        nom="Acheteur", telephone="+237670000991", password="mot-de-passe-solide"
    )
    categorie = Categorie.objects.create(nom="Favoris", slug="favoris")

    def annonce(titre, statut=Annonce.Statut.ACTIVE):
        return Annonce.objects.create(
            vendeur=vendeur, categorie=categorie, titre=titre, description="Bon état",
            prix="1000.00", ville="Douala", statut=statut,
        )

    return acheteur, annonce


def test_ajout_idempotent_liste_et_retrait(scene):
    acheteur, annonce = scene
    premiere, seconde = annonce("Premier"), annonce("Second")
    client = APIClient()

    for cible in (premiere, seconde, premiere):
        reponse = client.post(reverse("favoris"), {"annonce_id": cible.id}, format="json",
                              **headers(acheteur))
        assert reponse.status_code == 204
    assert Favori.objects.count() == 2

    liste = client.get(reverse("favoris"), **headers(acheteur)).json()
    assert [a["titre"] for a in liste["results"]] == ["Second", "Premier"]

    for _ in range(2):
        assert client.delete(
            reverse("favori-detail", args=[premiere.id]), **headers(acheteur)
        ).status_code == 204
    assert Favori.objects.count() == 1


def test_annonce_hors_vente(scene):
    acheteur, annonce = scene
    client = APIClient()
    en_attente = annonce("Pas encore validée", Annonce.Statut.EN_ATTENTE_MODERATION)

    reponse = client.post(reverse("favoris"), {"annonce_id": en_attente.id}, format="json",
                          **headers(acheteur))
    assert reponse.status_code == 422

    vendue = annonce("Bientôt vendue")
    client.post(reverse("favoris"), {"annonce_id": vendue.id}, format="json",
                **headers(acheteur))
    Annonce.objects.filter(pk=vendue.id).update(statut=Annonce.Statut.VENDUE)
    assert client.get(reverse("favoris"), **headers(acheteur)).json()["count"] == 0


def test_connexion_requise(scene):
    assert APIClient().get(reverse("favoris")).status_code == 401
