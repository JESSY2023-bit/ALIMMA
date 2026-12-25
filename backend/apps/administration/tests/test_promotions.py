"""Codes promo globaux de l'administrateur : liste, création, fin, suppression."""
from datetime import timedelta

import pytest
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.commandes.models import CodePromo
from apps.paiements.tests.test_sequestre import headers


@pytest.fixture
def admin(db):
    return Utilisateur.objects.create_user(
        nom="Admin Promo", telephone="+237670000970", password="mot-de-passe-solide",
        role="administrateur",
    )


def creer(client, admin, **corps):
    aujourd_hui = timezone.localdate()
    donnees = {"code": "noel-25", "reduction_pct": "10", "date_debut": str(aujourd_hui),
               "date_fin": str(aujourd_hui + timedelta(days=10))}
    donnees.update(corps)
    return client.post(reverse("admin-promotions"), donnees, format="json", **headers(admin))


@pytest.mark.django_db
def test_creation_liste_et_fin(admin):
    client = APIClient()

    reponse = creer(client, admin)
    assert reponse.status_code == 201
    promo = reponse.json()
    assert promo["code"] == "NOEL-25"
    assert promo["en_cours"] is True
    assert CodePromo.objects.get().type == CodePromo.Type.GLOBALE

    liste = client.get(reverse("admin-promotions"), **headers(admin)).json()
    assert [p["code"] for p in liste["results"]] == ["NOEL-25"]

    for _ in range(2):  # idempotent
        fin = client.post(reverse("admin-promotion-terminer", args=[promo["id"]]),
                          **headers(admin))
        assert fin.status_code == 200
    assert fin.json()["est_actif"] is False and fin.json()["en_cours"] is False
    actions = list(JournalModeration.objects.values_list("action", flat=True).order_by("id"))
    assert actions == ["promotion_creee", "promotion_terminee"]


@pytest.mark.django_db
def test_validations(admin):
    client = APIClient()
    hier = str(timezone.localdate() - timedelta(days=1))
    creer(client, admin)
    for corps in (
        {"code": "Noel-25"},                                   # déjà pris (casse ignorée)
        {"code": "NOUVEAU", "reduction_montant": 500},         # les deux réductions
        {"code": "NOUVEAU", "reduction_pct": None},            # aucune réduction
        {"code": "NOUVEAU", "reduction_pct": "95"},            # trop forte
        {"code": "NOUVEAU", "date_fin": hier},                 # déjà finie
        {"code": "a b"},                                       # caractères interdits
    ):
        assert creer(client, admin, **corps).status_code == 422, corps
    doublon = creer(client, admin, code="NOEL-25").json()
    assert doublon["details"]["code"] == ["Ce code existe déjà."]


@pytest.mark.django_db
def test_suppression_seulement_si_jamais_utilise(admin):
    client = APIClient()
    neuf = creer(client, admin).json()
    utilise = creer(client, admin, code="UTILISE").json()
    CodePromo.objects.filter(pk=utilise["id"]).update(usage_actuel=1)

    assert client.delete(reverse("admin-promotion-detail", args=[neuf["id"]]),
                         **headers(admin)).status_code == 204
    refus = client.delete(reverse("admin-promotion-detail", args=[utilise["id"]]),
                          **headers(admin))
    assert refus.status_code == 409
    assert refus.json()["code"] == "PROMO_USED"
    assert CodePromo.objects.filter(pk=utilise["id"]).exists()


@pytest.mark.django_db
def test_reserve_a_l_administrateur(admin):
    simple = Utilisateur.objects.create_user(
        nom="Simple", telephone="+237670000971", password="mot-de-passe-solide"
    )
    client = APIClient()
    assert client.get(reverse("admin-promotions"), **headers(simple)).status_code == 403
    assert creer(client, simple).status_code == 403
    boutique = CodePromo.objects.create(
        code="BOUTIQUE", type=CodePromo.Type.BOUTIQUE, vendeur=simple, reduction_pct=5,
        date_debut=timezone.now(), date_fin=timezone.now() + timedelta(days=1),
    )
    # Les codes d'un vendeur ne sont pas gérés ici.
    assert client.post(reverse("admin-promotion-terminer", args=[boutique.id]),
                       **headers(admin)).status_code == 404
