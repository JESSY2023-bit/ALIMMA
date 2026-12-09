"""Séquestre et reversement vendeur (B2) avec la passerelle simulée.

Chaque règle de la tâche a son test : blocage au paiement, libération à la
fin, remboursement à l'annulation, gel pendant un litige, pas de double
reversement, nouvel essai puis alerte, issue incertaine, registre en ajout
seul et invariant « encaissé = remboursé + commission + reversé ».
"""
import json
from datetime import timedelta
from unittest import mock

import pytest
from django.core.management import CommandError, call_command
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Utilisateur
from apps.catalogue.models import Annonce, Categorie
from apps.commandes.etats import TransitionInvalide, transitionner
from apps.commandes.models import Commande, HistoriqueStatutCommande, Paiement, ParametreSite
from apps.commandes.services_commandes import creer_commande
from apps.notifications.models import Notification
from apps.paiements import sequestre
from apps.paiements.models import (
    CompteReversement,
    MouvementNonModifiable,
    MouvementSequestre,
)
from apps.paiements.passerelles.simulee import PasserelleSimulee, signer
from apps.paiements.services import appliquer_resultat, initier_paiement

PRIX = 15000
Statut = Commande.Statut


def headers(utilisateur):
    """En-tête JWT d'un acteur de test."""
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(utilisateur)}"}


@pytest.fixture
def acteurs(db):
    """Vendeur et acheteur au téléphone vérifié."""
    vendeur = Utilisateur.objects.create_user(
        nom="Vendeur séquestre", telephone="+237670000901", password="mot-de-passe-solide"
    )
    acheteur = Utilisateur.objects.create_user(
        nom="Acheteur séquestre", telephone="+237670000902", password="mot-de-passe-solide"
    )
    return vendeur, acheteur


def compte_vendeur(vendeur, numero="+237670000000", recent=False):
    """Compte de reversement du vendeur, ancien par défaut (délai de sécurité écoulé)."""
    compte = CompteReversement.objects.create(
        utilisateur=vendeur, operateur="mtn", numero=numero, nom_titulaire="Jean Vendeur"
    )
    if not recent:
        CompteReversement.objects.filter(pk=compte.pk).update(
            updated_at=timezone.now() - timedelta(days=2)
        )
    return compte


def commande_payee(acteurs, telephone="+237670000000"):
    """Commande de 15 000 FCFA payée par Mobile Money (passerelle simulée)."""
    vendeur, acheteur = acteurs
    categorie, _ = Categorie.objects.get_or_create(nom="Séquestre", slug="sequestre")
    annonce = Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Sac", description="Cuir",
        prix=f"{PRIX}.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    commande, _ = creer_commande(
        acheteur=acheteur,
        donnees={
            "annonce_id": annonce.id,
            "mode_paiement": Commande.ModePaiement.MOBILE_MONEY,
            "mode_remise": Commande.ModeRemise.MAIN_PROPRE,
            "ville": "Douala",
            "quartier": "Akwa",
            "repere": "Marché central",
            "telephone_contact": acheteur.telephone,
        },
    )
    tentative = initier_paiement(commande=commande, telephone=telephone, operateur="mtn")
    passerelle = PasserelleSimulee()
    passerelle.simuler(tentative.reference, "succes")
    appliquer_resultat(passerelle.verifier_statut(tentative.reference))
    commande.refresh_from_db()
    return commande


def amener_a_livree(commande):
    """Le vendeur accepte puis remet l'article."""
    transitionner(commande, Statut.ACCEPTEE, commande.vendeur)
    return transitionner(commande, Statut.LIVREE, commande.vendeur)


def terminer(commande):
    """Parcours complet jusqu'à la confirmation de réception par l'acheteur."""
    amener_a_livree(commande)
    return transitionner(commande, Statut.TERMINEE, commande.acheteur)


def lignes(commande, type_):
    """Lignes du séquestre d'un type donné pour une commande."""
    return MouvementSequestre.objects.filter(commande=commande, type=type_)


def executer_tout():
    """Exécute comme le worker toutes les lignes en attente jamais envoyées."""
    for mouvement_id in MouvementSequestre.objects.filter(
        statut="en_attente", tentatives=0
    ).values_list("id", flat=True):
        sequestre.executer_mouvement(mouvement_id)


# --- Règles principales -------------------------------------------------------


@pytest.mark.django_db
def test_paiement_confirme_bloque_l_argent(acteurs):
    """Paiement confirmé → une ligne « blocage » du montant total."""
    commande = commande_payee(acteurs)

    blocage = lignes(commande, "blocage").get()
    assert commande.statut == Statut.ATTENTE_VENDEUR
    assert blocage.montant == commande.montant_total == PRIX
    assert blocage.statut == "effectue"
    assert sequestre.soldes(commande.id)["bloque_restant"] == PRIX


@pytest.mark.django_db
def test_commande_terminee_libere_commission_et_reverse_le_vendeur(acteurs):
    """Fin de commande → libération, commission 5 %, reversement du reste."""
    vendeur, _ = acteurs
    compte_vendeur(vendeur)
    commande = commande_payee(acteurs)
    assert commande.commission_alimma == 750

    terminer(commande)

    assert lignes(commande, "liberation").get().montant == PRIX
    assert lignes(commande, "commission").get().montant == 750
    reversement = lignes(commande, "reversement").get()
    assert reversement.montant == PRIX - 750
    assert reversement.statut == "en_attente"
    assert reversement.telephone == "+237670000000"
    assert reversement.nom_beneficiaire == "Jean Vendeur"

    executer_tout()
    reversement.refresh_from_db()
    assert reversement.reference_externe.startswith("sim-trf-")
    sequestre.suivre_sequestre()  # relecture : la simulation se termine
    reversement.refresh_from_db()
    assert reversement.statut == "effectue"
    assert Notification.objects.filter(
        destinataire=vendeur, gabarit="reversement_effectue"
    ).exists()
    call_command("verifier_sequestre")


@pytest.mark.django_db
def test_commission_figee_a_la_commande(acteurs):
    """Un changement de taux après l'achat ne touche pas la vente en cours."""
    ParametreSite.objects.create(cle="commission_pourcentage", valeur="10")
    ParametreSite.objects.create(cle="frais_service_fcfa", valeur="200")
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    assert commande.commission_alimma == 1500 + 200

    ParametreSite.objects.filter(cle="commission_pourcentage").update(valeur="50")
    terminer(commande)

    assert lignes(commande, "commission").get().montant == 1700
    assert lignes(commande, "reversement").get().montant == PRIX - 1700


@pytest.mark.django_db
@pytest.mark.parametrize("acteur", ["vendeur", "acheteur"])
def test_annulation_apres_paiement_rembourse_l_acheteur(acteurs, acteur):
    """Commande payée puis annulée → remboursement intégral, puis invariant vérifié."""
    commande = commande_payee(acteurs)

    transitionner(commande, Statut.ANNULEE, getattr(commande, acteur))

    remboursement = lignes(commande, "remboursement").get()
    assert remboursement.montant == PRIX
    assert remboursement.telephone == "+237670000000"
    executer_tout()
    sequestre.suivre_sequestre()
    remboursement.refresh_from_db()
    assert remboursement.statut == "effectue"
    assert Paiement.objects.get(commande=commande).statut == Paiement.Statut.REMBOURSE
    assert not lignes(commande, "liberation").exists()
    call_command("verifier_sequestre")


@pytest.mark.django_db
def test_litige_gele_l_argent_jusqu_a_la_decision(acteurs):
    """Litige ouvert → aucune libération ; décision du modérateur → libération."""
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    amener_a_livree(commande)
    transitionner(commande, Statut.LITIGE, commande.acheteur, "Article abîmé", via_litige=True)

    sequestre.suivre_sequestre()
    commande.refresh_from_db()
    with pytest.raises(ValueError):
        sequestre.liberer(commande)
    assert not lignes(commande, "liberation").exists()
    assert sequestre.soldes(commande.id)["bloque_restant"] == PRIX

    moderateur = Utilisateur.objects.create_user(
        nom="Modo", telephone="+237670000903", password="mot-de-passe-solide",
        role="moderateur",
    )
    # Hors de l'app litiges (ex. route « confirmer-reception »), refusé.
    with pytest.raises(TransitionInvalide):
        transitionner(commande, Statut.TERMINEE, moderateur)
    transitionner(
        commande, Statut.TERMINEE, moderateur, "Litige tranché pour le vendeur", via_litige=True
    )
    assert lignes(commande, "liberation").exists()


@pytest.mark.django_db
def test_litige_tranche_pour_l_acheteur_rembourse(acteurs):
    """Litige gagné par l'acheteur (« remboursee ») → remboursement intégral."""
    commande = commande_payee(acteurs)
    amener_a_livree(commande)
    transitionner(commande, Statut.LITIGE, commande.acheteur, via_litige=True)
    moderateur = Utilisateur.objects.create_user(
        nom="Modo", telephone="+237670000904", password="mot-de-passe-solide",
        role="moderateur",
    )

    transitionner(commande, Statut.REMBOURSEE, moderateur, via_litige=True)

    assert lignes(commande, "remboursement").get().montant == PRIX
    assert not lignes(commande, "reversement").exists()


@pytest.mark.django_db
def test_commande_livree_terminee_apres_72_h_sans_litige(acteurs):
    """Sans action de l'acheteur, la commande se termine seule après 72 h."""
    compte_vendeur(acteurs[0])
    recente = commande_payee(acteurs)
    ancienne = commande_payee(acteurs)
    amener_a_livree(recente)
    amener_a_livree(ancienne)
    HistoriqueStatutCommande.objects.filter(
        commande=ancienne, nouveau_statut=Statut.LIVREE
    ).update(created_at=timezone.now() - timedelta(hours=73))

    call_command("traiter_echeances_commandes")

    ancienne.refresh_from_db()
    recente.refresh_from_db()
    assert ancienne.statut == Statut.TERMINEE
    assert recente.statut == Statut.LIVREE
    assert lignes(ancienne, "reversement").exists()
    assert not lignes(recente, "liberation").exists()


# --- Pas de double reversement ------------------------------------------------


@pytest.mark.django_db
def test_double_declenchement_ne_reverse_qu_une_fois(acteurs):
    """Tâches rejouées, liberer appelé deux fois : un seul envoi d'argent."""
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    terminer(commande)
    commande.refresh_from_db()

    with mock.patch.object(
        PasserelleSimulee,
        "initier_reversement",
        autospec=True,
        side_effect=PasserelleSimulee.initier_reversement,
    ) as envoi:
        sequestre.liberer(commande)
        sequestre.programmer_reversement(commande)
        sequestre.suivre_sequestre()
        reversement = lignes(commande, "reversement").get()
        sequestre.executer_mouvement(reversement.id)
        sequestre.executer_mouvement(reversement.id)
        sequestre.suivre_sequestre()
        sequestre.suivre_sequestre()

    assert envoi.call_count == 1
    assert lignes(commande, "liberation").count() == 1
    assert lignes(commande, "commission").count() == 1
    assert lignes(commande, "reversement").count() == 1


@pytest.mark.django_db
def test_base_interdit_deux_reversements_actifs(acteurs):
    """Même en contournant le code, PostgreSQL refuse un second reversement actif."""
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    terminer(commande)

    with pytest.raises(DatabaseError), transaction.atomic():
        MouvementSequestre.objects.create(
            commande=commande, type="reversement", montant=1, statut="en_attente",
            reference="REV-test-doublon",
        )


# --- Compte de reversement ----------------------------------------------------


@pytest.mark.django_db
def test_sans_compte_le_reversement_attend_puis_part(acteurs):
    """Sans compte : SMS d'invitation ; le reversement part quand le compte existe."""
    vendeur, _ = acteurs
    commande = commande_payee(acteurs)
    terminer(commande)

    assert not lignes(commande, "reversement").exists()
    assert Notification.objects.filter(
        destinataire=vendeur, gabarit="compte_reversement_requis"
    ).count() == 1

    compte_vendeur(vendeur)
    assert sequestre.suivre_sequestre()["reversements"] == 1
    assert lignes(commande, "reversement").get().montant == PRIX - 750


@pytest.mark.django_db
def test_compte_modifie_recemment_retarde_le_reversement(acteurs, settings):
    """Après un changement de compte, l'argent attend le délai de sécurité."""
    compte = compte_vendeur(acteurs[0], recent=True)
    commande = commande_payee(acteurs)
    terminer(commande)
    assert not lignes(commande, "reversement").exists()

    CompteReversement.objects.filter(pk=compte.pk).update(
        updated_at=timezone.now()
        - timedelta(hours=settings.REVERSEMENT_DELAI_CHANGEMENT_COMPTE_HEURES + 1)
    )
    sequestre.suivre_sequestre()
    assert lignes(commande, "reversement").exists()


@pytest.mark.django_db
def test_api_compte_reversement_exige_le_code_sms(client, acteurs):
    """Code envoyé au téléphone du compte ; mauvais code refusé ; numéro masqué."""
    vendeur, _ = acteurs
    assert client.get("/v1/vendeur/compte-reversement", **headers(vendeur)).status_code == 404

    with mock.patch("apps.accounts.services.secrets.randbelow", return_value=123456):
        envoi = client.post("/v1/vendeur/compte-reversement/code", **headers(vendeur))
    assert envoi.status_code == 202

    corps = {"operateur": "orange", "numero": "690000123", "nom_titulaire": " Jean  Vendeur "}
    mauvais = client.put(
        "/v1/vendeur/compte-reversement", {**corps, "code": "000000"},
        content_type="application/json", **headers(vendeur),
    )
    assert mauvais.status_code == 422
    assert mauvais.json()["code"] == "VALIDATION_ERROR"
    assert "code" in mauvais.json()["details"]
    assert not CompteReversement.objects.exists()

    bon = client.put(
        "/v1/vendeur/compte-reversement", {**corps, "code": "123456"},
        content_type="application/json", **headers(vendeur),
    )
    assert bon.status_code == 200
    assert bon.json()["numero_masque"] == "***123"
    assert "690000123" not in json.dumps(bon.json())
    compte = CompteReversement.objects.get()
    assert compte.numero == "+237690000123"
    assert compte.nom_titulaire == "Jean Vendeur"
    assert Notification.objects.filter(gabarit="compte_reversement_modifie").exists()

    # Le code est à usage unique : il ne permet pas un second changement.
    rejoue = client.put(
        "/v1/vendeur/compte-reversement", {**corps, "code": "123456"},
        content_type="application/json", **headers(vendeur),
    )
    assert rejoue.status_code == 422


@pytest.mark.django_db
def test_releve_ne_montre_que_mes_reversements(client, acteurs):
    """Le relevé est paginé et limité aux ventes du compte connecté."""
    vendeur, acheteur = acteurs
    compte_vendeur(vendeur)
    commande = commande_payee(acteurs)
    terminer(commande)

    mien = client.get("/v1/vendeur/reversements", **headers(vendeur)).json()
    autre = client.get("/v1/vendeur/reversements", **headers(acheteur)).json()

    assert mien["count"] == 1
    assert mien["results"][0]["montant"] == PRIX - 750
    assert mien["results"][0]["numero_masque"] == "***000"
    assert autre["count"] == 0


# --- Échecs et issues incertaines ---------------------------------------------


@pytest.mark.django_db
def test_echec_reessaye_puis_alerte_les_administrateurs(acteurs, settings, caplog):
    """Échec certain → nouvel essai au passage suivant ; au 3e échec, alerte."""
    administrateur = Utilisateur.objects.create_user(
        nom="Admin", telephone="+237670000905", password="mot-de-passe-solide",
        role="administrateur",
    )
    compte_vendeur(acteurs[0], numero="+237670000002")  # numéro « échec » de la simulation
    commande = commande_payee(acteurs)
    terminer(commande)

    for _ in range(settings.SEQUESTRE_MAX_ECHECS):
        executer_tout()
        sequestre.suivre_sequestre()  # relit l'échec puis recrée un reversement

    assert lignes(commande, "reversement").filter(statut="echoue").count() == 3
    assert not lignes(commande, "reversement").filter(statut="en_attente").exists()
    assert "Alerte séquestre" in caplog.text
    assert Notification.objects.filter(
        destinataire=administrateur, gabarit="alerte_sequestre"
    ).exists()
    # Les essais s'arrêtent : un nouveau passage ne crée plus rien.
    sequestre.suivre_sequestre()
    assert lignes(commande, "reversement").count() == 3


@pytest.mark.django_db
def test_issue_incertaine_jamais_renvoyee_puis_cloturee_a_la_main(acteurs, caplog):
    """Coupure pendant l'envoi → pas de renvoi automatique ; un admin clôture."""
    compte_vendeur(acteurs[0], numero="+237670000003")  # numéro « coupure »
    commande = commande_payee(acteurs)
    terminer(commande)

    executer_tout()
    reversement = lignes(commande, "reversement").get()
    assert reversement.statut == "en_attente"
    assert reversement.erreur.startswith("Issue incertaine")
    assert "Alerte séquestre" in caplog.text

    with mock.patch.object(PasserelleSimulee, "initier_reversement") as envoi:
        sequestre.suivre_sequestre()
        executer_tout()
    envoi.assert_not_called()
    assert lignes(commande, "reversement").count() == 1

    call_command(
        "cloturer_mouvement", reversement.reference,
        statut="effectue", motif="Transfert vu « complete » chez la passerelle",
    )
    reversement.refresh_from_db()
    assert reversement.statut == "effectue"
    call_command("verifier_sequestre")


@pytest.mark.django_db
def test_webhook_de_transfert_signe_termine_le_reversement(client, acteurs):
    """Un webhook « transfer.complete » signé fait relire et clôturer la ligne."""
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    terminer(commande)
    executer_tout()
    reversement = lignes(commande, "reversement").get()

    corps = json.dumps(
        {"type": "transfer.complete", "data": {"reference": reversement.reference_externe}}
    ).encode()
    reponse = client.post(
        "/v1/paiements/webhook/simulee", corps, content_type="application/json",
        HTTP_X_SIMULATION_SIGNATURE=signer(corps),
    )

    assert reponse.status_code == 200
    reversement.refresh_from_db()
    assert reversement.statut == "effectue"


@pytest.mark.django_db
def test_double_paiement_rembourse_le_second(acteurs):
    """Deux tentatives payées : la commande est confirmée, le second paiement rendu."""
    commande = commande_payee(acteurs)
    paiement = Paiement.objects.get(commande=commande)
    tentative = paiement.tentatives.create(
        reference="ALM-double-1", passerelle="simulee", operateur="mtn",
        telephone="+237670000000", montant=paiement.montant,
    )
    passerelle = PasserelleSimulee()
    passerelle.initier_paiement(tentative)
    passerelle.simuler(tentative.reference, "succes")

    resume = appliquer_resultat(passerelle.verifier_statut(tentative.reference))

    assert resume == "double encaissement : remboursement lancé"
    assert lignes(commande, "blocage").count() == 2
    remboursement = lignes(commande, "remboursement").get()
    assert remboursement.tentative_paiement == tentative


# --- Registre en ajout seul et invariant --------------------------------------


@pytest.mark.django_db
def test_registre_en_ajout_seul(acteurs):
    """Une ligne terminée ne se modifie ni ne se supprime, même en SQL direct."""
    commande = commande_payee(acteurs)
    blocage = lignes(commande, "blocage").get()

    blocage.montant = 1
    with pytest.raises(MouvementNonModifiable):
        blocage.save()
    with pytest.raises(MouvementNonModifiable):
        blocage.delete()
    with pytest.raises(DatabaseError), transaction.atomic():
        MouvementSequestre.objects.filter(pk=blocage.pk).update(montant=1)
    with pytest.raises(DatabaseError), transaction.atomic():
        MouvementSequestre.objects.filter(pk=blocage.pk).delete()


@pytest.mark.django_db
def test_verifier_sequestre_detecte_une_incoherence(acteurs):
    """Un reversement supérieur à l'argent libéré fait échouer la vérification."""
    compte_vendeur(acteurs[0])
    commande = commande_payee(acteurs)
    terminer(commande)
    executer_tout()
    sequestre.suivre_sequestre()
    call_command("verifier_sequestre")

    # Ligne frauduleuse ajoutée directement : l'argent sort deux fois.
    MouvementSequestre.objects.create(
        commande=commande, type="remboursement", montant=PRIX, statut="effectue",
        reference="RMB-test-fraude",
    )
    with pytest.raises(CommandError):
        call_command("verifier_sequestre")


@pytest.mark.django_db
def test_paiement_a_la_livraison_n_utilise_pas_le_sequestre(acteurs):
    """Une commande COD terminée ne crée aucune ligne : ALIMMA n'a rien encaissé."""
    vendeur, acheteur = acteurs
    categorie = Categorie.objects.create(nom="COD", slug="cod")
    annonce = Annonce.objects.create(
        vendeur=vendeur, categorie=categorie, titre="Chaise", description="Bois",
        prix="5000.00", ville="Douala", statut=Annonce.Statut.ACTIVE,
    )
    commande, _ = creer_commande(
        acheteur=acheteur,
        donnees={
            "annonce_id": annonce.id, "mode_paiement": Commande.ModePaiement.COD,
            "mode_remise": Commande.ModeRemise.MAIN_PROPRE, "ville": "Douala",
            "quartier": "Akwa", "repere": "Gare", "telephone_contact": acheteur.telephone,
        },
    )
    terminer(commande)
    assert not MouvementSequestre.objects.filter(commande=commande).exists()
