"""Parcours complet du paiement Mobile Money avec la passerelle simulée."""
import json
from datetime import timedelta
from unittest import mock

import pytest
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.catalogue.models import Annonce, Categorie
from apps.commandes.etats import transitionner
from apps.commandes.models import Commande, Paiement
from apps.commandes.services_commandes import creer_commande
from apps.paiements.models import EvenementPaiement, MouvementSequestre, TentativePaiement
from apps.paiements.passerelles import ErreurPasserelle
from apps.paiements.passerelles.simulee import PasserelleSimulee, signer


def headers(utilisateur):
    """En-tête JWT d'un acteur de test."""
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


@pytest.fixture
def acteurs(db):
    """Vendeur et acheteur, tous deux avec un numéro vérifié."""
    vendeur = Utilisateur.objects.create_user(
        nom="Vendeur MoMo", telephone="+237670000801", password="mot-de-passe-solide"
    )
    acheteur = Utilisateur.objects.create_user(
        nom="Acheteur MoMo", telephone="+237670000802", password="mot-de-passe-solide"
    )
    return vendeur, acheteur


def nouvelle_commande(acteurs, mode=Commande.ModePaiement.MOBILE_MONEY):
    """Crée une annonce de 15 000 FCFA et la commande correspondante."""
    vendeur, acheteur = acteurs
    categorie, _ = Categorie.objects.get_or_create(nom="Paiement", slug="paiement")
    annonce = Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Montre", description="Neuve",
        prix="15000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    commande, _ = creer_commande(
        acheteur=acheteur,
        donnees={
            "annonce_id": annonce.id,
            "mode_paiement": mode,
            "mode_remise": Commande.ModeRemise.MAIN_PROPRE,
            "ville": "Douala",
            "quartier": "Akwa",
            "repere": "Rond-point Deido",
            "telephone_contact": acheteur.telephone,
        },
    )
    return commande


def payer(client, commande, acheteur, **corps):
    """Lance le paiement de la commande par l'API, comme le frontend."""
    donnees = {"telephone": "670000000", "operateur": "mtn", **corps}
    return client.post(
        f"/v1/commandes/{commande.id}/paiement",
        donnees,
        content_type="application/json",
        **headers(acheteur),
    )


def simuler(client, reference, resultat, **extra):
    """Décide de l'issue d'un paiement simulé via la route de développement."""
    return client.post(
        f"/v1/dev/paiements/{reference}/simuler",
        {"resultat": resultat, **extra},
        content_type="application/json",
    )


@pytest.mark.django_db
def test_parcours_complet_commande_payee_puis_transmise_au_vendeur(client, acteurs):
    """Commande → paiement simulé réussi → commande « attente_vendeur »."""
    commande = nouvelle_commande(acteurs)
    assert commande.statut == Commande.Statut.ATTENTE_PAIEMENT
    assert commande.paiement.expire_at is not None

    reponse = payer(client, commande, acteurs[1])
    assert reponse.status_code == 202
    corps = reponse.json()
    assert corps["statut"] == "en_attente"
    assert corps["statut_tentative"] == "en_attente"
    assert corps["montant"] == commande.montant_total
    # Le numéro national est normalisé au format international.
    assert TentativePaiement.objects.get().telephone == "+237670000000"

    simulation = simuler(client, corps["reference"], "succes")
    assert simulation.status_code == 200
    assert simulation.json()["statut"] == "paye"

    commande.refresh_from_db()
    paiement = Paiement.objects.get(commande=commande)
    assert commande.statut == Commande.Statut.ATTENTE_VENDEUR
    assert paiement.paye_at is not None
    assert paiement.reference_transaction == corps["reference"]
    assert paiement.passerelle == "simulee"
    assert commande.historique_statuts.last().motif == "Paiement Mobile Money confirmé."


@pytest.mark.django_db
def test_suivi_visible_par_le_vendeur_mais_pas_par_un_tiers(client, acteurs):
    """Le GET de suivi suit les mêmes règles de visibilité que la commande."""
    commande = nouvelle_commande(acteurs)
    tiers = Utilisateur.objects.create_user(
        nom="Tiers", telephone="+237670000809", password="mot-de-passe-solide"
    )

    url = f"/v1/commandes/{commande.id}/paiement"
    assert client.get(url, **headers(acteurs[0])).status_code == 200
    assert client.get(url, **headers(tiers)).status_code == 404


@pytest.mark.django_db
def test_seul_lacheteur_peut_payer(client, acteurs):
    """Le vendeur voit la commande mais ne peut pas déclencher le paiement."""
    commande = nouvelle_commande(acteurs)

    reponse = payer(client, commande, acteurs[0])

    assert reponse.status_code == 403
    assert not TentativePaiement.objects.exists()


@pytest.mark.django_db
def test_commande_paiement_a_la_livraison_refusee(client, acteurs):
    """Une commande COD ne se paie pas par Mobile Money."""
    commande = nouvelle_commande(acteurs, mode=Commande.ModePaiement.COD)

    reponse = payer(client, commande, acteurs[1])

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "PAYMENT_NOT_APPLICABLE"


@pytest.mark.django_db
def test_paiement_refuse_apres_echeance(client, acteurs):
    """Passé expire_at, plus aucune demande n'est envoyée au téléphone."""
    commande = nouvelle_commande(acteurs)
    Paiement.objects.filter(commande=commande).update(
        expire_at=timezone.now() - timedelta(minutes=1)
    )

    reponse = payer(client, commande, acteurs[1])

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "PAYMENT_EXPIRED"


@pytest.mark.django_db
def test_commande_deja_payee_ne_peut_etre_payee_deux_fois(client, acteurs):
    """Une seconde demande après succès est refusée."""
    commande = nouvelle_commande(acteurs)
    simuler(client, payer(client, commande, acteurs[1]).json()["reference"], "succes")

    reponse = payer(client, commande, acteurs[1])

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "PAYMENT_ALREADY_DONE"


@pytest.mark.django_db
def test_telephone_ou_operateur_invalide(client, acteurs):
    """Le numéro doit être camerounais et l'opérateur MTN ou Orange."""
    commande = nouvelle_commande(acteurs)

    mauvais_numero = payer(client, commande, acteurs[1], telephone="12345")
    mauvais_operateur = payer(client, commande, acteurs[1], operateur="wave")

    assert mauvais_numero.status_code == 422
    assert mauvais_operateur.status_code == 422


@pytest.mark.django_db
def test_echec_puis_relance_reussie(client, acteurs):
    """Un échec laisse la commande en attente ; l'acheteur peut relancer."""
    commande = nouvelle_commande(acteurs)
    premiere = payer(client, commande, acteurs[1]).json()["reference"]

    echec = simuler(client, premiere, "echec")
    assert echec.json()["statut"] == "echoue"
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ATTENTE_PAIEMENT

    relance = payer(client, commande, acteurs[1], operateur="orange", telephone="690000000")
    assert relance.status_code == 202
    assert relance.json()["statut"] == "en_attente"
    assert relance.json()["reference"] != premiere

    simuler(client, relance.json()["reference"], "succes")
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ATTENTE_VENDEUR
    assert Paiement.objects.get(commande=commande).operateur == "orange"


@pytest.mark.django_db
def test_montant_falsifie_ne_confirme_rien(client, acteurs, caplog):
    """Un montant différent ne confirme rien ; l'argent reçu est rendu (B2)."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]

    reponse = simuler(client, reference, "succes", montant=100)

    assert reponse.json()["statut"] == "en_attente"
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ATTENTE_PAIEMENT
    resultat = EvenementPaiement.objects.get().resultat
    assert resultat == "refusé : montant incohérent, remboursement lancé"
    assert "montant incohérent" in caplog.text
    remboursement = MouvementSequestre.objects.get(type="remboursement")
    assert remboursement.montant == 100
    assert remboursement.statut == "en_attente"


@pytest.mark.django_db
def test_webhook_signature_invalide_refuse_et_journalise(client, acteurs):
    """Un faux webhook est refusé (403), gardé pour audit, sans aucun effet."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    corps = json.dumps({"type": "payment.complete", "data": {"reference": reference}})

    reponse = client.post(
        "/v1/paiements/webhook/simulee",
        corps,
        content_type="application/json",
        HTTP_X_SIMULATION_SIGNATURE="signature-forgee",
    )

    assert reponse.status_code == 403
    assert reponse.json()["code"] == "INVALID_SIGNATURE"
    evenement = EvenementPaiement.objects.get()
    assert evenement.signature_valide is False
    assert evenement.traite_at is None
    assert Paiement.objects.get(commande=commande).statut == Paiement.Statut.EN_ATTENTE


@pytest.mark.django_db
def test_webhook_signe_mais_paiement_non_confirme_par_la_passerelle(client, acteurs):
    """Un webhook « complete » valide ne suffit pas : la passerelle fait foi."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    corps = json.dumps({"type": "payment.complete", "data": {"reference": reference}}).encode()

    reponse = client.post(
        "/v1/paiements/webhook/simulee",
        corps,
        content_type="application/json",
        HTTP_X_SIMULATION_SIGNATURE=signer(corps),
    )

    # Enregistré, mais la passerelle dit toujours « en attente ».
    assert reponse.status_code == 200
    assert Paiement.objects.get(commande=commande).statut == Paiement.Statut.EN_ATTENTE


@pytest.mark.django_db
def test_webhook_rejoue_est_idempotent(client, acteurs):
    """Le même webhook reçu deux fois n'est enregistré et appliqué qu'une fois."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    corps, entetes = PasserelleSimulee().simuler(reference, "succes")

    for _ in range(2):
        reponse = client.post(
            "/v1/paiements/webhook/simulee",
            corps,
            content_type="application/json",
            HTTP_X_SIMULATION_SIGNATURE=entetes["X-Simulation-Signature"],
        )
        assert reponse.status_code == 200

    assert EvenementPaiement.objects.count() == 1
    assert commande.historique_statuts.filter(
        nouveau_statut=Commande.Statut.ATTENTE_VENDEUR
    ).count() == 1


@pytest.mark.django_db
def test_paiement_recu_apres_annulation_est_rembourse(client, acteurs, caplog):
    """Un paiement tardif sur une commande annulée ne la ressuscite pas."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    transitionner(commande, Commande.Statut.ANNULEE, None, "Paiement expiré.")

    simuler(client, reference, "succes")

    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ANNULEE
    resultat = EvenementPaiement.objects.get().resultat
    assert resultat == "payé après annulation : remboursement lancé"
    assert "n'attend plus de paiement" in caplog.text
    remboursement = MouvementSequestre.objects.get(type="remboursement")
    assert remboursement.montant == commande.montant_total


@pytest.mark.django_db
def test_suivi_rattrape_un_webhook_perdu(client, acteurs):
    """Si le webhook n'arrive jamais, le GET de suivi relit la passerelle."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    # L'agrégateur passe le paiement à « payé » mais le webhook est perdu.
    PasserelleSimulee().simuler(reference, "succes")

    reponse = client.get(f"/v1/commandes/{commande.id}/paiement", **headers(acteurs[1]))

    assert reponse.json()["statut"] == "paye"
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ATTENTE_VENDEUR


@pytest.mark.django_db
def test_passerelle_indisponible_renvoie_502(client, acteurs):
    """Une panne de l'agrégateur donne un message neutre et une tentative échouée."""
    commande = nouvelle_commande(acteurs)
    with mock.patch.object(
        PasserelleSimulee, "initier_paiement", side_effect=ErreurPasserelle("panne")
    ):
        reponse = payer(client, commande, acteurs[1])

    assert reponse.status_code == 502
    assert reponse.json()["code"] == "PAYMENT_GATEWAY_ERROR"
    assert "panne" not in reponse.json()["message"]
    assert TentativePaiement.objects.get().statut == TentativePaiement.Statut.ECHOUEE


@pytest.mark.django_db
def test_fournisseur_inconnu_ou_inactif(client):
    """Seule la passerelle configurée (et la simulée en dev) reçoit des webhooks."""
    assert client.post("/v1/paiements/webhook/paypal", {}).status_code == 404
    # notchpay existe mais n'est pas la passerelle configurée en test.
    assert client.post("/v1/paiements/webhook/notchpay", {}).status_code == 404


@pytest.mark.django_db
def test_simulation_indisponible_hors_developpement(client, acteurs, settings):
    """La route de simulation répond 404 quand la simulation est désactivée."""
    commande = nouvelle_commande(acteurs)
    reference = payer(client, commande, acteurs[1]).json()["reference"]
    # Configuration de production : Notch Pay actif, simulation coupée.
    settings.PAIEMENT_SIMULATION_ACTIVE = False
    settings.PAIEMENT_PASSERELLE = "notchpay"

    assert simuler(client, reference, "succes").status_code == 404
    assert client.post(
        "/v1/paiements/webhook/simulee", {}, content_type="application/json"
    ).status_code == 404


@pytest.mark.django_db
def test_echeance_utilise_le_delai_configure(acteurs, settings):
    """traiter_echeances_commandes annule au-delà de PAIEMENT_EXPIRATION_MINUTES."""
    from django.core.management import call_command

    settings.PAIEMENT_EXPIRATION_MINUTES = 30
    commande = nouvelle_commande(acteurs)
    Commande.objects.filter(pk=commande.pk).update(
        created_at=timezone.now() - timedelta(minutes=20)
    )
    call_command("traiter_echeances_commandes")
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ATTENTE_PAIEMENT

    Commande.objects.filter(pk=commande.pk).update(
        created_at=timezone.now() - timedelta(minutes=31)
    )
    call_command("traiter_echeances_commandes")
    commande.refresh_from_db()
    assert commande.statut == Commande.Statut.ANNULEE
