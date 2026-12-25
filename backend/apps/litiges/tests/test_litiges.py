"""Litiges et arbitrage (B4) : ouverture, réponse, décision, effet sur le séquestre.

Les commandes sont payées par la passerelle simulée (aides reprises des tests
du séquestre B2) ; l'argent est donc réellement bloqué au séquestre.
"""
from datetime import timedelta
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.commandes.models import Commande, HistoriqueStatutCommande
from apps.litiges.models import Litige
from apps.paiements import sequestre
from apps.paiements.tests.test_sequestre import (  # noqa: F401 (fixture)
    PRIX,
    acteurs,
    amener_a_livree,
    commande_payee,
    compte_vendeur,
    executer_tout,
    headers,
    lignes,
)

Statut = Commande.Statut


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def moderateur(db):
    return Utilisateur.objects.create_user(
        nom="Modo litiges", telephone="+237670000950", password="mot-de-passe-solide",
        role="moderateur",
    )


@pytest.fixture
def media(settings, tmp_path):
    """Les photos du dossier sont écrites dans un dossier temporaire."""
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


def photo(nom="preuve.png"):
    contenu = BytesIO()
    Image.new("RGB", (8, 8), "red").save(contenu, format="PNG")
    return SimpleUploadedFile(nom, contenu.getvalue(), content_type="image/png")


def commande_livree(acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    compte_vendeur(commande.vendeur)
    return amener_a_livree(commande)


def ouvrir(client, commande, **donnees):
    corps = {"motif": "endommage", "description": "Le sac est arrivé déchiré."}
    corps.update(donnees)
    return client.post(
        reverse("commande-litige", args=[commande.id]),
        corps,
        format="multipart",
        **headers(commande.acheteur),
    )


def decider(client, litige_id, moderateur, **corps):  # noqa: F811
    return client.post(
        reverse("moderation-litige-decision", args=[litige_id]),
        corps,
        format="json",
        **headers(moderateur),
    )


@pytest.mark.django_db
def test_parcours_complet_ouverture_reponse_decision_partielle(
    client, acteurs, moderateur, media  # noqa: F811
):
    """Ouverture → réponse du vendeur → remboursement partiel → reste au vendeur."""
    commande = commande_livree(acteurs)

    reponse = ouvrir(client, commande, photos=[photo(), photo("2.png")])
    assert reponse.status_code == 201, reponse.json()
    litige = reponse.json()
    assert litige["statut"] == "ouvert"
    assert [p["auteur"] for p in litige["pieces"]] == ["acheteur", "acheteur"]
    commande.refresh_from_db()
    assert commande.statut == Statut.LITIGE

    # Pendant le litige, rien n'est libéré, même par la tâche planifiée.
    sequestre.suivre_sequestre()
    assert not lignes(commande, "liberation").exists()

    reponse = client.post(
        reverse("litige-reponse", args=[litige["id"]]),
        {"texte": "Le sac était intact à la remise.", "photos": [photo()]},
        format="multipart",
        **headers(commande.vendeur),
    )
    assert reponse.status_code == 200, reponse.json()
    assert reponse.json()["statut"] == "en_examen"

    file = client.get(reverse("moderation-litiges"), **headers(moderateur)).json()
    assert [element["id"] for element in file] == [litige["id"]]

    reponse = decider(
        client, litige["id"], moderateur,
        issue="partiel", montant_rembourse=5000, motif="Dommage partiel constaté.",
    )
    assert reponse.status_code == 200, reponse.json()
    assert reponse.json()["statut"] == "resolu_partiel"
    assert reponse.json()["montant_rembourse"] == 5000

    commande.refresh_from_db()
    assert commande.statut == Statut.TERMINEE
    assert lignes(commande, "remboursement").get().montant == 5000
    assert lignes(commande, "liberation").get().montant == PRIX - 5000
    executer_tout()
    soldes = sequestre.soldes(commande.id)
    assert soldes["bloque_restant"] == 0
    assert JournalModeration.objects.filter(
        action="litige_tranche_partiel", cible_id=litige["id"]
    ).exists()


@pytest.mark.django_db
def test_decision_pour_l_acheteur_rembourse_tout(
    client, acteurs, moderateur, media  # noqa: F811
):
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]

    reponse = decider(
        client, litige_id, moderateur, issue="acheteur", motif="Article jamais reçu."
    )

    assert reponse.status_code == 200
    commande.refresh_from_db()
    assert commande.statut == Statut.REMBOURSEE
    assert lignes(commande, "remboursement").get().montant == PRIX
    assert not lignes(commande, "liberation").exists()


@pytest.mark.django_db
def test_decision_pour_le_vendeur_libere(
    client, acteurs, moderateur, media  # noqa: F811
):
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]

    reponse = decider(
        client, litige_id, moderateur, issue="vendeur", motif="Preuves du vendeur."
    )

    assert reponse.status_code == 200
    commande.refresh_from_db()
    assert commande.statut == Statut.TERMINEE
    assert lignes(commande, "liberation").get().montant == PRIX
    assert not lignes(commande, "remboursement").exists()
    # Une seconde décision est refusée.
    reponse = decider(client, litige_id, moderateur, issue="acheteur", motif="Changement d'avis")
    assert reponse.status_code == 409
    assert reponse.json()["code"] == "DISPUTE_CLOSED"


@pytest.mark.django_db
def test_ouverture_refusee_apres_le_delai(client, acteurs, settings, media):  # noqa: F811
    commande = commande_livree(acteurs)
    HistoriqueStatutCommande.objects.filter(
        commande=commande, nouveau_statut=Statut.LIVREE
    ).update(
        created_at=timezone.now()
        - timedelta(hours=settings.SEQUESTRE_DELAI_CONFIRMATION_HEURES + 1)
    )

    reponse = ouvrir(client, commande)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "DISPUTE_NOT_ALLOWED"
    assert not Litige.objects.exists()


@pytest.mark.django_db
def test_double_ouverture_refusee(client, acteurs, media):  # noqa: F811
    commande = commande_livree(acteurs)
    assert ouvrir(client, commande).status_code == 201

    reponse = ouvrir(client, commande)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "DISPUTE_EXISTS"


@pytest.mark.django_db
def test_ouverture_refusee_avant_livraison_et_pour_le_vendeur(
    client, acteurs, media  # noqa: F811
):
    commande = commande_payee(acteurs)
    assert ouvrir(client, commande).status_code == 409

    commande = amener_a_livree(commande)
    reponse = client.post(
        reverse("commande-litige", args=[commande.id]),
        {"motif": "autre", "description": "Je conteste ma propre vente."},
        format="json",
        **headers(commande.vendeur),
    )
    assert reponse.status_code == 403


@pytest.mark.django_db
def test_partiel_superieur_ou_egal_au_montant_paye_refuse(
    client, acteurs, moderateur, media  # noqa: F811
):
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]

    for montant in (PRIX, PRIX + 1):
        reponse = decider(
            client, litige_id, moderateur,
            issue="partiel", montant_rembourse=montant, motif="Montant trop élevé.",
        )
        assert reponse.status_code == 422
        assert "montant_rembourse" in reponse.json()["details"]
    # Montant manquant pour « partiel », ou fourni pour une autre issue.
    sans_montant = decider(client, litige_id, moderateur, issue="partiel", motif="Sans montant")
    assert sans_montant.status_code == 422
    assert decider(
        client, litige_id, moderateur, issue="vendeur", montant_rembourse=10, motif="Incohérent"
    ).status_code == 422
    commande.refresh_from_db()
    assert commande.statut == Statut.LITIGE
    assert not lignes(commande, "remboursement").exists()


@pytest.mark.django_db
def test_reponse_unique_et_dans_le_delai(client, acteurs, media):  # noqa: F811
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]
    url = reverse("litige-reponse", args=[litige_id])

    # L'acheteur ne peut pas répondre à la place du vendeur.
    assert client.post(url, {"texte": "Moi aussi"}, format="json",
                       **headers(commande.acheteur)).status_code == 403
    assert client.post(url, {"texte": "Ma réponse"}, format="json",
                       **headers(commande.vendeur)).status_code == 200
    reponse = client.post(url, {"texte": "Seconde réponse"}, format="json",
                          **headers(commande.vendeur))
    assert reponse.status_code == 409
    assert reponse.json()["code"] == "DISPUTE_RESPONSE_CLOSED"


@pytest.mark.django_db
def test_reponse_refusee_apres_48h(client, acteurs, media):  # noqa: F811
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]
    Litige.objects.filter(pk=litige_id).update(
        date_limite_reponse=timezone.now() - timedelta(minutes=1)
    )

    reponse = client.post(
        reverse("litige-reponse", args=[litige_id]), {"texte": "Trop tard"}, format="json",
        **headers(commande.vendeur),
    )

    assert reponse.status_code == 409


@pytest.mark.django_db
def test_permissions_et_visibilite(client, acteurs, moderateur, media):  # noqa: F811
    commande = commande_livree(acteurs)
    litige_id = ouvrir(client, commande).json()["id"]
    intrus = Utilisateur.objects.create_user(
        nom="Intrus", telephone="+237670000951", password="mot-de-passe-solide"
    )

    # Un tiers ne voit pas le dossier (404) et ne peut ni trancher ni lire la file.
    assert client.get(reverse("litige-detail", args=[litige_id]),
                      **headers(intrus)).status_code == 404
    tranche = decider(client, litige_id, intrus, issue="vendeur", motif="Je tranche")
    assert tranche.status_code == 403
    assert client.get(reverse("moderation-litiges"), **headers(intrus)).status_code == 403
    # Les deux parties voient le dossier dans « mes litiges ».
    for partie in (commande.acheteur, commande.vendeur):
        liste = client.get(reverse("litiges"), **headers(partie)).json()
        assert [element["id"] for element in liste] == [litige_id]
    assert client.get(reverse("litige-detail", args=[litige_id]),
                      **headers(moderateur)).status_code == 200


@pytest.mark.django_db
def test_hors_app_litiges_la_commande_ne_sort_pas_du_litige(
    client, acteurs, moderateur, media  # noqa: F811
):
    """La route « confirmer-reception » ne contourne pas l'arbitrage."""
    commande = commande_livree(acteurs)
    ouvrir(client, commande)

    for acteur in (commande.acheteur, moderateur):
        reponse = client.post(
            reverse("commande-confirmer-reception", args=[commande.id]), format="json",
            **headers(acteur),
        )
        assert reponse.status_code in (404, 409)
    commande.refresh_from_db()
    assert commande.statut == Statut.LITIGE
    assert not lignes(commande, "liberation").exists()
