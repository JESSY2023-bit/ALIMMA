"""Tests du stock d'exemplaires d'une annonce dans le cycle d'achat direct."""
import pytest
from django.db import IntegrityError, transaction
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.catalogue.models import Annonce, AnnonceImage, Categorie
from apps.commandes.etats import transitionner
from apps.commandes.models import Commande
from apps.commandes.services_commandes import ConflitCommande, creer_commande


def headers(utilisateur):
    """Construit l'en-tête JWT d'un acteur de test."""
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


def donnees(annonce):
    """Corps minimal d'une commande COD pour le service de création."""
    return {
        "annonce_id": annonce.id,
        "mode_paiement": Commande.ModePaiement.COD,
        "mode_remise": Commande.ModeRemise.LIVRAISON_VENDEUR,
        "ville": "Douala",
        "quartier": "Akwa",
        "repere": "Carrefour",
        "telephone_contact": "+237670000702",
    }


@pytest.fixture
def acteurs(db):
    """Crée un vendeur et trois acheteurs distincts."""
    vendeur = Utilisateur.objects.create_user(
        nom="Vendeur stock", telephone="+237670000701", password="mot-de-passe-solide"
    )
    acheteurs = [
        Utilisateur.objects.create_user(
            nom=f"Acheteur {i}", telephone=f"+23767000071{i}", password="mot-de-passe-solide"
        )
        for i in range(3)
    ]
    return vendeur, acheteurs


@pytest.fixture
def annonce(acteurs):
    """Annonce active proposant deux exemplaires identiques."""
    categorie = Categorie.objects.create(nom="Stock", slug="stock")
    annonce = Annonce.objects.create(
        vendeur=acteurs[0], categorie=categorie, titre="Chargeur USB-C",
        description="Neuf, sous blister.", prix="5000.00", ville="Douala",
        statut=Annonce.Statut.ACTIVE, quantite_disponible=2,
    )
    AnnonceImage.objects.create(annonce=annonce, url="https://exemple.test/a.webp", ordre=0)
    return annonce


@pytest.mark.django_db
def test_chaque_commande_engage_un_exemplaire(acteurs, annonce):
    """Le premier achat laisse l'annonce en vente, le dernier la réserve."""
    _, acheteurs = acteurs

    creer_commande(acheteur=acheteurs[0], donnees=donnees(annonce))
    annonce.refresh_from_db()
    assert annonce.quantite_disponible == 1
    assert annonce.statut == Annonce.Statut.ACTIVE

    creer_commande(acheteur=acheteurs[1], donnees=donnees(annonce))
    annonce.refresh_from_db()
    assert annonce.quantite_disponible == 0
    assert annonce.statut == Annonce.Statut.RESERVEE

    with pytest.raises(ConflitCommande):
        creer_commande(acheteur=acheteurs[2], donnees=donnees(annonce))


@pytest.mark.django_db
def test_annulation_rend_lexemplaire_et_remet_en_vente(acteurs, annonce):
    """Une annulation sur une annonce épuisée la réactive avec un exemplaire."""
    vendeur, acheteurs = acteurs
    creer_commande(acheteur=acheteurs[0], donnees=donnees(annonce))
    commande, _ = creer_commande(acheteur=acheteurs[1], donnees=donnees(annonce))

    transitionner(commande, Commande.Statut.ANNULEE, vendeur, "Rupture")

    annonce.refresh_from_db()
    assert annonce.quantite_disponible == 1
    assert annonce.statut == Annonce.Statut.ACTIVE


@pytest.mark.django_db
def test_annonce_vendue_seulement_quand_toutes_les_commandes_sont_closes(acteurs, annonce):
    """Tant qu'une commande reste en cours, l'annonce épuisée reste réservée."""
    vendeur, acheteurs = acteurs
    premiere, _ = creer_commande(acheteur=acheteurs[0], donnees=donnees(annonce))
    seconde, _ = creer_commande(acheteur=acheteurs[1], donnees=donnees(annonce))

    for commande, acheteur in ((premiere, acheteurs[0]), (seconde, acheteurs[1])):
        transitionner(commande, Commande.Statut.ACCEPTEE, vendeur)
        transitionner(commande, Commande.Statut.LIVREE, vendeur)

    transitionner(premiere, Commande.Statut.TERMINEE, acheteurs[0])
    annonce.refresh_from_db()
    assert annonce.statut == Annonce.Statut.RESERVEE

    transitionner(seconde, Commande.Statut.TERMINEE, acheteurs[1])
    annonce.refresh_from_db()
    assert annonce.statut == Annonce.Statut.VENDUE


@pytest.mark.django_db
def test_commande_terminee_laisse_en_vente_une_annonce_avec_stock(acteurs, annonce):
    """Il reste un exemplaire : la fin d'une commande ne marque pas l'annonce vendue."""
    vendeur, acheteurs = acteurs
    commande, _ = creer_commande(acheteur=acheteurs[0], donnees=donnees(annonce))
    transitionner(commande, Commande.Statut.ACCEPTEE, vendeur)
    transitionner(commande, Commande.Statut.LIVREE, vendeur)
    transitionner(commande, Commande.Statut.TERMINEE, acheteurs[0])

    annonce.refresh_from_db()
    assert annonce.statut == Annonce.Statut.ACTIVE
    assert annonce.quantite_disponible == 1


@pytest.mark.django_db
def test_vendeur_reapprovisionne_une_annonce_reservee(client, acteurs, annonce):
    """Le réapprovisionnement remet l'annonce en vente sans nouvelle modération."""
    vendeur, acheteurs = acteurs
    creer_commande(acheteur=acheteurs[0], donnees=donnees(annonce))
    creer_commande(acheteur=acheteurs[1], donnees=donnees(annonce))

    response = client.patch(
        f"/v1/annonces/{annonce.id}",
        {"quantite_disponible": 5},
        content_type="application/json",
        **headers(vendeur),
    )

    assert response.status_code == 200
    assert response.json()["quantite_disponible"] == 5
    assert response.json()["statut"] == Annonce.Statut.ACTIVE


@pytest.mark.django_db
@pytest.mark.parametrize("valeur", [0, -1, 10000])
def test_stock_hors_bornes_refuse(client, acteurs, annonce, valeur):
    """Le vendeur ne peut déclarer ni un stock nul ou négatif, ni un stock aberrant."""
    response = client.patch(
        f"/v1/annonces/{annonce.id}",
        {"quantite_disponible": valeur},
        content_type="application/json",
        **headers(acteurs[0]),
    )

    assert response.status_code == 422
    annonce.refresh_from_db()
    assert annonce.quantite_disponible == 2


@pytest.mark.django_db
def test_stock_expose_dans_le_detail_public(client, annonce):
    """Le détail public indique combien d'exemplaires restent disponibles."""
    response = client.get(f"/v1/annonces/{annonce.id}")

    assert response.status_code == 200
    assert response.json()["quantite_disponible"] == 2


@pytest.mark.django_db
def test_contrainte_sql_refuse_un_stock_negatif(annonce):
    """La base garantit l'invariant même en cas d'écriture hors service."""
    with pytest.raises(IntegrityError), transaction.atomic():
        Annonce.objects.filter(pk=annonce.pk).update(quantite_disponible=-1)
