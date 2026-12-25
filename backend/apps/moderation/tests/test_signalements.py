"""Signalements (B5) : création, doublon, quota, décisions de la modération."""
import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.avis.models import Avis
from apps.catalogue.models import Annonce, Categorie
from apps.moderation.models import Signalement
from apps.paiements.tests.test_sequestre import commande_payee, terminer


def headers(utilisateur):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


def compte(telephone, role="utilisateur", nom="Compte test"):
    return Utilisateur.objects.create_user(
        nom=nom, telephone=telephone, password="mot-de-passe-solide", role=role
    )


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def scene(db):
    """Un vendeur avec une annonce active, un utilisateur et un modérateur."""
    vendeur = compte("+237670000960", nom="Vendeur signalé")
    temoin = compte("+237670000961", nom="Témoin")
    moderateur = compte("+237670000962", role="moderateur")
    categorie, _ = Categorie.objects.get_or_create(nom="Signalements", slug="signalements")
    annonce = Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Téléphone", description="Neuf",
        prix="50000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    return vendeur, temoin, moderateur, annonce


def signaler(client, auteur, type_, cible_id, motif="Arnaque probable"):
    return client.post(
        reverse("signalements"),
        {"type": type_, "cible_id": cible_id, "motif": motif},
        format="json",
        **headers(auteur),
    )


def traiter(client, moderateur, signalement_id, action, motif="Vérifié par la modération"):
    return client.post(
        reverse("moderation-signalement-traiter", args=[signalement_id]),
        {"action": action, "motif": motif},
        format="json",
        **headers(moderateur),
    )


def test_signalement_puis_masquage_de_l_annonce(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    reponse = signaler(client, temoin, "annonce", annonce.id)
    assert reponse.status_code == 201
    signalement_id = reponse.json()["id"]

    file = client.get(reverse("moderation-signalements"), **headers(moderateur)).json()
    assert [s["id"] for s in file] == [signalement_id]

    reponse = traiter(client, moderateur, signalement_id, "masquer")
    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "traite"
    annonce.refresh_from_db()
    assert annonce.statut == Annonce.Statut.REJETEE
    assert JournalModeration.objects.filter(
        action="annonce_masquee", cible_type="annonce", cible_id=annonce.id
    ).exists()
    # Déjà traité : une seconde décision est refusée.
    assert traiter(client, moderateur, signalement_id, "classer").status_code == 409


def test_doublon_ouvert_refuse_mais_autre_auteur_accepte(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    assert signaler(client, temoin, "annonce", annonce.id).status_code == 201

    reponse = signaler(client, temoin, "annonce", annonce.id)
    assert reponse.status_code == 409
    assert reponse.json()["code"] == "REPORT_EXISTS"

    autre = compte("+237670000963")
    assert signaler(client, autre, "annonce", annonce.id).status_code == 201
    # La décision clôt les deux signalements de la même annonce.
    premier = Signalement.objects.order_by("id").first()
    traiter(client, moderateur, premier.id, "classer")
    assert not Signalement.objects.filter(statut__in=Signalement.STATUTS_OUVERTS).exists()


def test_suspension_du_compte_signale(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    signalement_id = signaler(client, temoin, "utilisateur", vendeur.id).json()["id"]

    assert traiter(client, moderateur, signalement_id, "suspendre").status_code == 200

    vendeur.refresh_from_db()
    assert vendeur.est_actif is False
    assert JournalModeration.objects.filter(action="utilisateur_suspendu").exists()


def test_un_compte_de_gestion_ne_se_suspend_pas_par_signalement(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    autre_modo = compte("+237670000964", role="moderateur")
    Annonce.objects.create(
        vendeur=autre_modo, categorie=annonce.categorie, titre="Livre", description="Bon état",
        prix="1000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    signalement_id = signaler(client, temoin, "utilisateur", autre_modo.id).json()["id"]

    assert traiter(client, moderateur, signalement_id, "suspendre").status_code == 403
    autre_modo.refresh_from_db()
    assert autre_modo.est_actif is True


def test_masquer_un_avis_recalcule_la_note(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    commande = commande_payee((vendeur, temoin))
    terminer(commande)
    avis_id = client.post(
        reverse("avis"), {"commande_id": commande.id, "note": 1, "commentaire": "Insultes"},
        format="json", **headers(temoin),
    ).json()["id"]
    vendeur.refresh_from_db()
    assert vendeur.nb_avis == 1
    signalement_id = signaler(client, vendeur, "avis", avis_id, "Avis injurieux").json()["id"]

    assert traiter(client, moderateur, signalement_id, "masquer").status_code == 200

    vendeur.refresh_from_db()
    assert Avis.objects.get(pk=avis_id).masque is True
    assert vendeur.nb_avis == 0


def test_cibles_invalides(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    # Soi-même, élément inexistant, compte sans annonce (non public), type inconnu.
    assert signaler(client, vendeur, "annonce", annonce.id).status_code == 422
    assert signaler(client, temoin, "annonce", 999999).status_code == 422
    assert signaler(client, vendeur, "utilisateur", temoin.id).status_code == 422
    assert signaler(client, temoin, "commentaire", 1).status_code == 422


def test_permissions_moderation(client, scene):
    vendeur, temoin, moderateur, annonce = scene
    signalement_id = signaler(client, temoin, "annonce", annonce.id).json()["id"]

    assert client.get(reverse("moderation-signalements"), **headers(temoin)).status_code == 403
    assert traiter(client, temoin, signalement_id, "classer").status_code == 403
    assert client.post(reverse("signalements"), {}, format="json").status_code == 401


def test_quota_de_signalements(client, scene, settings):
    vendeur, temoin, moderateur, annonce = scene
    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"], "signalement": "1/day"
        },
    }
    cache.clear()
    from rest_framework.throttling import SimpleRateThrottle

    anciens = SimpleRateThrottle.THROTTLE_RATES
    SimpleRateThrottle.THROTTLE_RATES = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    try:
        assert signaler(client, temoin, "annonce", annonce.id).status_code == 201
        assert signaler(client, temoin, "utilisateur", vendeur.id).status_code == 429
    finally:
        SimpleRateThrottle.THROTTLE_RATES = anciens
