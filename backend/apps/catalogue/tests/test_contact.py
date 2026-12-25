"""Catégories publiques et contact du vendeur."""
import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.catalogue.models import Annonce, Categorie


def headers(utilisateur):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


@pytest.fixture
def annonce(db):
    vendeur = Utilisateur.objects.create_user(
        nom="Awa Vendeuse", telephone="+237670000960", password="mot-de-passe-solide"
    )
    categorie = Categorie.objects.create(nom="Mode", slug="mode-contact")
    Categorie.objects.create(nom="Sacs", slug="sacs-contact", parent=categorie)
    return Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Sac en cuir", description="Neuf",
        prix="15000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )


@pytest.fixture
def acheteur(db):
    return Utilisateur.objects.create_user(
        nom="Paul", telephone="+237670000961", password="mot-de-passe-solide",
        telephone_verifie=True,
    )


def test_categories_publiques(annonce):
    corps = APIClient().get(reverse("categories")).json()

    racine = next(c for c in corps if c["slug"] == "mode-contact")
    assert [e["slug"] for e in racine["enfants"]] == ["sacs-contact"]


def test_contact_du_vendeur(annonce, acheteur):
    corps = APIClient().get(
        reverse("annonce-contact", args=[annonce.id]), **headers(acheteur)
    ).json()

    assert corps["telephone"] == "+237670000960"
    assert corps["vendeur_nom"] == "Awa Vendeuse"
    assert corps["whatsapp_url"].startswith("https://wa.me/237670000960?text=Bonjour")
    assert "Sac%20en%20cuir" in corps["whatsapp_url"]


def test_contact_protege(annonce, acheteur):
    client = APIClient()
    url = reverse("annonce-contact", args=[annonce.id])
    assert client.get(url).status_code == 401

    non_verifie = Utilisateur.objects.create_user(
        nom="Inconnu", telephone="+237670000962", password="mot-de-passe-solide",
        telephone_verifie=False,
    )
    assert client.get(url, **headers(non_verifie)).status_code == 403

    Annonce.objects.filter(pk=annonce.id).update(statut=Annonce.Statut.VENDUE)
    assert client.get(url, **headers(acheteur)).status_code == 404


def test_contact_limite(annonce, acheteur, settings):
    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"], "contact": "2/day"
        },
    }
    cache.clear()
    from rest_framework.throttling import SimpleRateThrottle

    anciens = SimpleRateThrottle.THROTTLE_RATES
    SimpleRateThrottle.THROTTLE_RATES = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    try:
        client = APIClient()
        url = reverse("annonce-contact", args=[annonce.id])
        codes = [client.get(url, **headers(acheteur)).status_code for _ in range(3)]
        assert codes == [200, 200, 429]
    finally:
        SimpleRateThrottle.THROTTLE_RATES = anciens
