"""Pilotage administrateur (D2) : statistiques, paramètres, journal."""
import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import Utilisateur
from apps.administration.models import JournalModeration
from apps.commandes.models import ParametreSite
from apps.paiements import sequestre
from apps.paiements.tests.test_sequestre import (  # noqa: F401 (fixture)
    PRIX,
    acteurs,
    commande_payee,
    compte_vendeur,
    headers,
    terminer,
)


@pytest.fixture
def admin(db):
    return Utilisateur.objects.create_user(
        nom="Admin Démo", telephone="+237670000980", password="mot-de-passe-solide",
        role="administrateur",
    )


@pytest.fixture
def client():
    return APIClient()


@pytest.mark.django_db
def test_statistiques_agregees(client, admin, acteurs):  # noqa: F811
    commande = commande_payee(acteurs)
    terminer(commande)

    corps = client.get(reverse("admin-statistiques"), **headers(admin)).json()

    assert corps["nb_commandes"] == 1
    assert corps["commandes_par_statut"] == {"terminee": 1}
    assert corps["volume_paye_fcfa"] == PRIX
    assert corps["commissions_fcfa"] == commande.commission_alimma
    assert corps["taux_litiges"] == 0
    assert corps["reverse_en_attente_fcfa"] == 0

    # Reversement programmé mais pas encore confirmé : compté « en attente ».
    commande.refresh_from_db()
    compte_vendeur(commande.vendeur)
    sequestre.liberer(commande)
    sequestre.programmer_reversement(commande)
    cache.clear()
    corps = client.get(reverse("admin-statistiques"), **headers(admin)).json()
    assert corps["reverse_en_attente_fcfa"] == PRIX - commande.commission_alimma
    assert corps["reverse_vendeurs_fcfa"] == 0
    assert corps["rembourse_en_attente_fcfa"] == 0
    assert corps["nb_annonces_actives"] >= 0


@pytest.mark.django_db
def test_statistiques_periode_et_format(client, admin, acteurs):  # noqa: F811
    commande_payee(acteurs)

    vide = client.get(
        reverse("admin-statistiques"), {"du": "2020-01-01", "au": "2020-01-31"},
        **headers(admin),
    ).json()
    assert vide["nb_commandes"] == 0
    assert vide["periode"] == {"du": "2020-01-01", "au": "2020-01-31"}
    # Courbe : un point par jour de la période, jours vides compris.
    assert len(vide["serie_commandes"]) == 31
    assert vide["serie_commandes"][0] == {"jour": "2020-01-01", "commandes": 0}

    tout = client.get(reverse("admin-statistiques"), **headers(admin)).json()
    assert len(tout["serie_commandes"]) == 30
    assert tout["serie_commandes"][-1]["commandes"] == 1

    mauvais = client.get(reverse("admin-statistiques"), {"du": "01/01/2020"}, **headers(admin))
    assert mauvais.status_code == 422


@pytest.mark.django_db
def test_reserve_a_l_administrateur(client, acteurs):  # noqa: F811
    moderateur = Utilisateur.objects.create_user(
        nom="Modo", telephone="+237670000981", password="mot-de-passe-solide",
        role="moderateur",
    )
    for acteur in (acteurs[0], moderateur):
        assert client.get(reverse("admin-statistiques"), **headers(acteur)).status_code == 403
        assert client.get(reverse("admin-parametres"), **headers(acteur)).status_code == 403
        assert client.get(reverse("admin-journal"), **headers(acteur)).status_code == 403


@pytest.mark.django_db
def test_parametres_lecture_et_modification_tracee(client, admin):
    reponse = client.patch(
        reverse("admin-parametres"),
        {"frais_livraison_defaut": "1500", "commission_pourcentage": "6"},
        format="json", **headers(admin),
    )

    assert reponse.status_code == 200
    valeurs = {p["cle"]: p["valeur"] for p in reponse.json()}
    assert valeurs["frais_livraison_defaut"] == "1500"
    assert ParametreSite.objects.get(cle="commission_pourcentage").valeur == "6"
    assert JournalModeration.objects.filter(action="parametre_modifie").count() == 2


@pytest.mark.django_db
def test_parametres_invalides_refuses_sans_rien_ecrire(client, admin):
    for corps in ({"cle_inconnue": "1"}, {"frais_livraison_defaut": "-5"},
                  {"commission_pourcentage": "150"},
                  {"frais_livraison_defaut": "1000", "commission_pourcentage": "abc"}):
        reponse = client.patch(reverse("admin-parametres"), corps, format="json",
                               **headers(admin))
        assert reponse.status_code == 422
    assert not ParametreSite.objects.exists()


@pytest.mark.django_db
def test_journal_filtre_et_journal_d_un_moderateur(client, admin):
    moderateur = Utilisateur.objects.create_user(
        nom="Modo Journal", telephone="+237670000982", password="mot-de-passe-solide",
        role="moderateur",
    )
    JournalModeration.objects.create(
        moderateur=moderateur, action="annonce_validee", cible_type="annonce", cible_id=1
    )
    JournalModeration.objects.create(
        moderateur=admin, action="utilisateur_suspendu", cible_type="utilisateur", cible_id=2
    )

    tout = client.get(reverse("admin-journal"), **headers(admin)).json()
    assert tout["count"] == 2
    filtre = client.get(
        reverse("admin-journal"), {"action": "annonce_validee"}, **headers(admin)
    ).json()
    assert [e["moderateur_nom"] for e in filtre["results"]] == ["Modo Journal"]
    du_modo = client.get(
        reverse("admin-moderateur-journal", args=[moderateur.id]), **headers(admin)
    ).json()
    assert du_modo["count"] == 1
    simple = Utilisateur.objects.create_user(
        nom="Simple", telephone="+237670000983", password="mot-de-passe-solide"
    )
    assert client.get(
        reverse("admin-moderateur-journal", args=[simple.id]), **headers(admin)
    ).status_code == 404
