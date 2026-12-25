"""Parcours d'achat complet, de l'inscription au reversement du vendeur (B10).

Tout passe par l'API publique, comme le ferait l'application :
1. le vendeur s'inscrit, reçoit son code par SMS, publie ; un modérateur valide ;
2. l'acheteur s'inscrit, achète, paie par Mobile Money (passerelle simulée,
   vrai webhook signé) ; le vendeur accepte ; l'acheteur donne son code de
   remise ; le vendeur déclare la remise ; l'acheteur confirme ;
3. le worker envoie les SMS et exécute le reversement ; on vérifie séquestre,
   commission, reversement, SMS reçus et historique des statuts.

Variantes : annulation avant acceptation, refus du vendeur, 24 h sans réponse,
litige gagné par l'acheteur, litige partiel. Aucun appel réseau : la
passerelle est simulée et les SMS arrivent dans une boîte de réception de test.

Chaque scénario se termine par ``verifier_sequestre`` : l'argent encaissé est
exactement réparti entre remboursements, commission et reversement.
"""
import re
from datetime import timedelta
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import Utilisateur
from apps.commandes.models import Commande, HistoriqueStatutCommande
from apps.notifications import jobs
from apps.notifications.models import Notification
from apps.notifications.tasks import envoyer_notification
from apps.paiements import sequestre
from apps.paiements.models import CompteReversement, MouvementSequestre

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

PRIX = 15000
MOT_DE_PASSE = "mot-de-passe-solide"
Statut = Commande.Statut


# --- Monde de test : téléphones, worker, application -------------------------


class BoiteSMS:
    """Remplace l'opérateur SMS : chaque message arrive dans la boîte du numéro."""

    nom = "console"

    def __init__(self):
        self.messages = {}

    def envoyer(self, telephone, message):
        self.messages.setdefault(telephone, []).append(message)

    def recus(self, telephone):
        return self.messages.get(telephone, [])

    def dernier_code(self, telephone):
        """Code à 6 chiffres du dernier SMS de vérification reçu."""
        for message in reversed(self.recus(telephone)):
            trouve = re.search(r"\b(\d{6})\b", message)
            if trouve:
                return trouve.group(1)
        raise AssertionError(f"Aucun code reçu sur {telephone}")


@pytest.fixture
def sms(monkeypatch):
    boite = BoiteSMS()
    monkeypatch.setattr("apps.notifications.tasks.fournisseur_sms", lambda: boite)
    return boite


@pytest.fixture
def medias(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


def worker():
    """Fait le travail du worker RQ : SMS, opérations d'argent, suivi planifié."""
    for notification_id in Notification.objects.filter(
        statut=Notification.Statut.EN_ATTENTE
    ).values_list("id", flat=True):
        envoyer_notification(notification_id)
    for mouvement_id in MouvementSequestre.objects.filter(
        statut=MouvementSequestre.Statut.EN_ATTENTE, tentatives=0
    ).values_list("id", flat=True):
        sequestre.executer_mouvement(mouvement_id)
    # Tâche planifiée toutes les 10 min : relit chez la passerelle les
    # opérations envoyées (la confirmation d'un transfert n'est pas immédiate).
    jobs.suivre_sequestre()
    for notification_id in Notification.objects.filter(
        statut=Notification.Statut.EN_ATTENTE
    ).values_list("id", flat=True):
        envoyer_notification(notification_id)


class App:
    """Un utilisateur devant l'application : son client HTTP et son jeton."""

    def __init__(self, telephone):
        self.telephone = telephone
        self.client = APIClient()

    def appeler(self, methode, url, donnees=None, attendu=200, format="json"):
        reponse = getattr(self.client, methode)(url, donnees, format=format)
        assert reponse.status_code == attendu, (url, reponse.status_code, reponse.content)
        return reponse.json() if reponse.content else None

    def post(self, url, donnees=None, attendu=200, format="json"):
        return self.appeler("post", url, donnees, attendu, format)

    def get(self, url, attendu=200):
        return self.appeler("get", url, None, attendu)

    def put(self, url, donnees, attendu=200):
        return self.appeler("put", url, donnees, attendu)

    def connecter(self):
        jetons = self.post(
            "/v1/auth/login", {"identifiant": self.telephone, "password": MOT_DE_PASSE}
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {jetons['access_token']}")
        return self

    @property
    def compte(self):
        return Utilisateur.objects.get(telephone=self.telephone)


def inscrire(sms, nom, telephone):
    """Inscription → SMS de vérification → code saisi → connexion."""
    app = App(telephone)
    corps = app.post(
        "/v1/auth/inscription",
        {"nom": nom, "telephone": telephone, "password": MOT_DE_PASSE},
        attendu=201,
    )
    assert corps["otp_requis"] is True
    worker()
    app.post("/v1/auth/verify-otp", {"telephone": telephone, "code": sms.dernier_code(telephone)})
    return app.connecter()


def moderateur():
    """Les comptes de modération sont créés par un administrateur."""
    Utilisateur.objects.create_user(
        nom="Modo Démo", telephone="+237670009999", password=MOT_DE_PASSE,
        role="moderateur", telephone_verifie=True,
    )
    return App("+237670009999").connecter()


def photo():
    contenu = BytesIO()
    Image.new("RGB", (64, 48), "green").save(contenu, format="JPEG")
    return SimpleUploadedFile("sac.jpg", contenu.getvalue(), content_type="image/jpeg")


@pytest.fixture
def monde(sms, medias, db):
    """Vendeur vérifié avec annonce validée et compte de reversement, acheteur inscrit."""
    from apps.catalogue.models import Categorie

    categorie = Categorie.objects.create(nom="Maroquinerie", slug="maroquinerie")
    vendeur = inscrire(sms, "Awa Vendeuse", "+237670001001")
    modo = moderateur()

    annonce = vendeur.post(
        "/v1/annonces",
        {
            "titre": "Sac en cuir", "description": "Sac en cuir neuf, fait main à Douala.",
            "prix": f"{PRIX}.00", "categorie_id": categorie.id, "ville": "Douala",
            "etat": "neuf", "type_vente": "fixe", "images": [photo()],
        },
        attendu=201,
        format="multipart",
    )
    assert annonce["statut"] == "en_attente_moderation"
    assert len(annonce["vignettes"]) == 1
    modo.post(f"/v1/moderation/annonces/{annonce['id']}/decision", {"decision": "valider"})

    # Compte qui recevra l'argent des ventes, confirmé par code SMS.
    vendeur.post("/v1/vendeur/compte-reversement/code", attendu=202)
    worker()
    vendeur.put(
        "/v1/vendeur/compte-reversement",
        {"operateur": "mtn", "numero": "670001001", "nom_titulaire": "Awa Vendeuse",
         "code": sms.dernier_code(vendeur.telephone)},
    )
    # Le délai de sécurité de 24 h après un changement de compte est écoulé.
    CompteReversement.objects.update(updated_at=timezone.now() - timedelta(days=2))

    acheteur = inscrire(sms, "Paul Acheteur", "+237670002002")
    return {"vendeur": vendeur, "acheteur": acheteur, "modo": modo, "annonce": annonce}


def acheter_et_payer(monde):
    """L'acheteur commande et paie par Mobile Money (webhook simulé signé)."""
    acheteur = monde["acheteur"]
    commande = acheteur.post(
        "/v1/commandes",
        {
            "annonce_id": monde["annonce"]["id"], "mode_paiement": "mobile_money",
            "mode_remise": "main_propre", "ville": "Douala", "quartier": "Akwa",
            "repere": "Devant la pharmacie du marché", "telephone_contact": acheteur.telephone,
        },
        attendu=201,
    )
    assert commande["statut"] == Statut.ATTENTE_PAIEMENT
    paiement = acheteur.post(
        f"/v1/commandes/{commande['id']}/paiement",
        {"telephone": "670002002", "operateur": "mtn"},
        attendu=202,
    )
    # L'acheteur valide sur son téléphone : la passerelle envoie le webhook.
    APIClient().post(
        f"/v1/dev/paiements/{paiement['reference']}/simuler", {"resultat": "succes"},
        format="json",
    )
    commande = acheteur.get(f"/v1/commandes/{commande['id']}")
    assert commande["statut"] == Statut.ATTENTE_VENDEUR
    return commande["id"]


def accepter_et_remettre(monde, commande_id):
    """Le vendeur accepte, puis remet l'article contre le code de l'acheteur."""
    monde["vendeur"].post(f"/v1/commandes/{commande_id}/accepter")
    code = monde["acheteur"].get(f"/v1/commandes/{commande_id}")["code_remise"]
    assert monde["vendeur"].get(f"/v1/commandes/{commande_id}")["code_remise"] is None
    commande = monde["vendeur"].post(
        f"/v1/commandes/{commande_id}/remettre", {"code_remise": code}
    )
    assert commande["statut"] == Statut.LIVREE


def mouvements(commande_id, type_):
    return MouvementSequestre.objects.filter(commande_id=commande_id, type=type_)


def total(commande_id, type_):
    return sum(m.montant for m in mouvements(commande_id, type_).filter(statut="effectue"))


def statuts(commande_id):
    return list(
        HistoriqueStatutCommande.objects.filter(commande_id=commande_id)
        .order_by("created_at", "id")
        .values_list("nouveau_statut", flat=True)
    )


# --- Parcours nominal ---------------------------------------------------------


def test_parcours_complet_jusqu_au_reversement(monde, sms):
    vendeur, acheteur = monde["vendeur"], monde["acheteur"]
    commande_id = acheter_et_payer(monde)
    accepter_et_remettre(monde, commande_id)

    commande = acheteur.post(f"/v1/commandes/{commande_id}/confirmer-reception")
    assert commande["statut"] == Statut.TERMINEE
    worker()

    commission = Commande.objects.get(pk=commande_id).commission_alimma
    assert commission == PRIX * 5 // 100  # commission provisoire de 5 %
    assert total(commande_id, "blocage") == PRIX
    assert total(commande_id, "commission") == commission
    assert total(commande_id, "reversement") == PRIX - commission
    assert not mouvements(commande_id, "remboursement").exists()
    assert sequestre.soldes(commande_id)["bloque_restant"] == 0

    releve = vendeur.get("/v1/vendeur/reversements")
    assert releve["results"][0]["montant"] == PRIX - commission
    assert releve["results"][0]["statut"] == "effectue"

    assert statuts(commande_id) == [
        Statut.ATTENTE_VENDEUR, Statut.ACCEPTEE, Statut.LIVREE, Statut.TERMINEE,
    ]
    # Le vendeur a été prévenu par SMS du paiement et du versement.
    assert any("reçu" in m or "versé" in m or "reversement" in m.lower()
               for m in sms.recus(vendeur.telephone))
    assert Notification.objects.filter(
        destinataire=vendeur.compte, gabarit="reversement_effectue",
        statut=Notification.Statut.ENVOYEE,
    ).exists()

    # L'acheteur peut maintenant noter le vendeur.
    acheteur.post("/v1/avis", {"commande_id": commande_id, "note": 5}, attendu=201)
    assert vendeur.compte.nb_avis == 1
    call_command("verifier_sequestre")


# --- Variantes ----------------------------------------------------------------


def _rembourse_integralement(commande_id):
    worker()
    assert total(commande_id, "remboursement") == PRIX
    assert not mouvements(commande_id, "reversement").exists()
    assert Commande.objects.get(pk=commande_id).annonce.statut == "active"
    call_command("verifier_sequestre")


def test_annulation_par_l_acheteur_avant_acceptation(monde):
    commande_id = acheter_et_payer(monde)

    monde["acheteur"].post(f"/v1/commandes/{commande_id}/annuler")

    assert Commande.objects.get(pk=commande_id).statut == Statut.ANNULEE
    _rembourse_integralement(commande_id)


def test_refus_du_vendeur(monde):
    commande_id = acheter_et_payer(monde)

    monde["vendeur"].post(
        f"/v1/commandes/{commande_id}/refuser", {"motif": "Article plus disponible."}
    )

    assert Commande.objects.get(pk=commande_id).statut == Statut.ANNULEE
    _rembourse_integralement(commande_id)


def test_vendeur_sans_reponse_pendant_24_h(monde):
    commande_id = acheter_et_payer(monde)
    Commande.objects.filter(pk=commande_id).update(
        created_at=timezone.now() - timedelta(hours=25)
    )

    jobs.traiter_echeances_commandes()  # tâche planifiée

    assert Commande.objects.get(pk=commande_id).statut == Statut.ANNULEE
    _rembourse_integralement(commande_id)


def _ouvrir_litige(monde, commande_id):
    litige = monde["acheteur"].post(
        f"/v1/commandes/{commande_id}/litige",
        {"motif": "endommage", "description": "La anse du sac est arrachée."},
        attendu=201,
    )
    monde["vendeur"].post(
        f"/v1/litiges/{litige['id']}/reponse", {"texte": "Le sac était intact à la remise."}
    )
    return litige["id"]


def test_litige_gagne_par_l_acheteur(monde):
    commande_id = acheter_et_payer(monde)
    accepter_et_remettre(monde, commande_id)
    litige_id = _ouvrir_litige(monde, commande_id)

    monde["modo"].post(
        f"/v1/moderation/litiges/{litige_id}/decision",
        {"issue": "acheteur", "motif": "Photos de l'acheteur probantes."},
    )

    assert Commande.objects.get(pk=commande_id).statut == Statut.REMBOURSEE
    _rembourse_integralement(commande_id)


def test_litige_partiel(monde):
    commande_id = acheter_et_payer(monde)
    accepter_et_remettre(monde, commande_id)
    litige_id = _ouvrir_litige(monde, commande_id)

    monde["modo"].post(
        f"/v1/moderation/litiges/{litige_id}/decision",
        {"issue": "partiel", "montant_rembourse": 5000, "motif": "Dommage léger."},
    )
    worker()

    assert Commande.objects.get(pk=commande_id).statut == Statut.TERMINEE
    assert total(commande_id, "remboursement") == 5000
    verse = total(commande_id, "reversement") + total(commande_id, "commission")
    assert verse == PRIX - 5000
    assert total(commande_id, "reversement") > 0
    call_command("verifier_sequestre")
