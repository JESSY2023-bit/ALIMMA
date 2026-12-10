"""Remplit la base avec des données de démonstration réalistes (D4).

    python manage.py peupler_demo
    python manage.py peupler_demo --mot-de-passe "secret-de-demo"

Crée, en passant par les vrais services (machine d'états, séquestre,
litiges, avis) :
- un administrateur, un modérateur, 3 vendeurs et 3 acheteurs vérifiés ;
- des catégories et une quinzaine d'annonces avec photos générées ;
- des commandes à chaque étape : en attente du vendeur, acceptée, livrée,
  terminée (avec avis et reversement), annulée (remboursée), en litige ;
- deux annonces en attente de modération et un signalement ouvert.

Sécurité :
- refusée si la passerelle de paiement simulée n'est pas active, donc
  jamais en production ;
- le mot de passe des comptes de démo est aléatoire (affiché à la fin) sauf
  si --mot-de-passe est donné ; il n'est jamais écrit dans le dépôt.

Idempotente : si les comptes de démo existent déjà, rien n'est recréé. Le
registre du séquestre étant en ajout seul, on ne « vide » pas une démo :
pour repartir de zéro, recréer la base (docker compose down -v).
"""
import secrets
from datetime import timedelta
from io import BytesIO

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw

from apps.accounts.models import Utilisateur
from apps.avis.services import laisser_avis
from apps.catalogue.models import Annonce, AnnonceImage, Categorie
from apps.commandes.etats import transitionner
from apps.commandes.models import Commande
from apps.commandes.services_commandes import creer_commande
from apps.litiges.services import ouvrir_litige
from apps.moderation.signalements import signaler
from apps.paiements import sequestre
from apps.paiements.models import CompteReversement, MouvementSequestre
from apps.paiements.passerelles.simulee import PasserelleSimulee
from apps.paiements.services import appliquer_resultat, initier_paiement
from config.media import enregistrer_image_et_vignette

# Numéros réservés à la démo (préfixe 699 00 0x xx) : faciles à reconnaître.
ADMIN = ("Admin Démo", "+237699000001", "administrateur")
MODERATEUR = ("Modo Démo", "+237699000002", "moderateur")
VENDEURS = [
    ("Awa Ngo Mbarga", "+237699000011"),
    ("Jean-Paul Fotso", "+237699000012"),
    ("Clarisse Ekane", "+237699000013"),
]
ACHETEURS = [
    ("Paul Atangana", "+237699000021"),
    ("Mireille Tchoua", "+237699000022"),
    ("Hervé Nkoulou", "+237699000023"),
]
CATEGORIES = [
    ("Téléphones", "telephones", "#1F6FEB"),
    ("Mode", "mode", "#D94F70"),
    ("Maison", "maison", "#2DA44E"),
    ("Électronique", "electronique", "#8250DF"),
]
# (titre, catégorie, prix, ville, quartier, vendeur)
ANNONCES = [
    ("iPhone 12 128 Go", "telephones", 180000, "Douala", "Akwa", 0),
    ("Samsung Galaxy A54", "telephones", 165000, "Yaoundé", "Bastos", 1),
    ("Tecno Camon 20", "telephones", 95000, "Douala", "Bonapriso", 2),
    ("Sac en cuir fait main", "mode", 15000, "Douala", "Bonamoussadi", 0),
    ("Robe en pagne wax", "mode", 12000, "Yaoundé", "Mvog-Ada", 2),
    ("Baskets Nike Air Max", "mode", 35000, "Douala", "Deïdo", 1),
    ("Canapé 3 places", "maison", 120000, "Douala", "Logpom", 1),
    ("Ventilateur sur pied", "maison", 18000, "Yaoundé", "Essos", 0),
    ("Marmite en fonte", "maison", 9000, "Bafoussam", "Centre", 2),
    ("Télévision LED 43 pouces", "electronique", 140000, "Douala", "Makepe", 0),
    ("Enceinte JBL Flip 5", "electronique", 45000, "Yaoundé", "Biyem-Assi", 1),
    ("Ordinateur portable HP", "electronique", 230000, "Douala", "Akwa", 2),
    ("Montre connectée", "electronique", 25000, "Kribi", "Centre", 0),
    ("Chaussures de ville", "mode", 22000, "Douala", "Akwa Nord", 1),
    ("Lampe de chevet", "maison", 7000, "Yaoundé", "Nlongkak", 2),
]
EN_ATTENTE_MODERATION = [
    ("Vélo tout terrain", "maison", 60000, "Douala", "Bepanda", 0),
    ("Casque Bluetooth", "electronique", 20000, "Yaoundé", "Emana", 1),
]


def photo(titre, couleur):
    """Image de produit générée : fond de couleur et titre écrit dessus."""
    image = Image.new("RGB", (900, 675), couleur)
    dessin = ImageDraw.Draw(image)
    dessin.rectangle((40, 520, 860, 640), fill="white")
    dessin.text((60, 560), titre, fill="black")
    contenu = BytesIO()
    image.save(contenu, format="JPEG", quality=85)
    return SimpleUploadedFile("photo.jpg", contenu.getvalue(), content_type="image/jpeg")


class Command(BaseCommand):
    help = "Remplit la base avec des données de démonstration (jamais en production)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--mot-de-passe",
            help="Mot de passe commun aux comptes de démo (aléatoire par défaut).",
        )

    def handle(self, *args, **options):
        if not settings.PAIEMENT_SIMULATION_ACTIVE:
            raise CommandError(
                "Refusé : la passerelle simulée n'est pas active (environnement de production ?)."
            )
        if Utilisateur.objects.filter(telephone=ADMIN[1]).exists():
            self.stdout.write("Les données de démonstration sont déjà en place : rien à faire.")
            return
        mot_de_passe = options.get("mot_de_passe") or secrets.token_urlsafe(9)

        with transaction.atomic():
            comptes = self._comptes(mot_de_passe)
            categories = self._categories()
            annonces = self._annonces(comptes, categories)
        # Hors de la transaction précédente : chaque étape d'une commande
        # passe par les services réels, avec leurs propres transactions.
        self._commandes(comptes, annonces)
        self._executer_sequestre()
        self._resume(mot_de_passe)

    # --- Étapes -----------------------------------------------------------------

    def _compte(self, nom, telephone, mot_de_passe, role="utilisateur"):
        return Utilisateur.objects.create_user(
            nom=nom, telephone=telephone, password=mot_de_passe, role=role,
            telephone_verifie=True,
        )

    def _comptes(self, mot_de_passe):
        vendeurs = [self._compte(n, t, mot_de_passe) for n, t in VENDEURS]
        for vendeur in vendeurs:
            CompteReversement.objects.create(
                utilisateur=vendeur, operateur="mtn",
                numero=vendeur.telephone.replace("+23769", "+23767"),
                nom_titulaire=vendeur.nom,
            )
        # Délai de sécurité des comptes de reversement déjà écoulé.
        CompteReversement.objects.update(updated_at=timezone.now() - timedelta(days=3))
        return {
            "admin": self._compte(*ADMIN[:2], mot_de_passe, ADMIN[2]),
            "moderateur": self._compte(*MODERATEUR[:2], mot_de_passe, MODERATEUR[2]),
            "vendeurs": vendeurs,
            "acheteurs": [self._compte(n, t, mot_de_passe) for n, t in ACHETEURS],
        }

    def _categories(self):
        categories = {}
        for nom, slug, couleur in CATEGORIES:
            categorie, _ = Categorie.objects.get_or_create(slug=slug, defaults={"nom": nom})
            categories[slug] = (categorie, couleur)
        return categories

    def _annonce(self, comptes, categories, ligne, statut):
        titre, slug, prix, ville, quartier, vendeur = ligne
        categorie, couleur = categories[slug]
        annonce = Annonce.objects.create(
            vendeur=comptes["vendeurs"][vendeur], categorie=categorie, titre=titre,
            description=f"{titre} en très bon état. Remise en main propre à {quartier}.",
            prix=f"{prix}.00", ville=ville, quartier=quartier, etat="occasion",
            type_vente="fixe", statut=statut,
            date_publication=timezone.now() if statut == Annonce.Statut.ACTIVE else None,
        )
        url, url_vignette = enregistrer_image_et_vignette(
            photo(titre, couleur), f"annonces/{annonce.id}"
        )
        AnnonceImage.objects.create(annonce=annonce, url=url, url_vignette=url_vignette, ordre=0)
        return annonce

    def _annonces(self, comptes, categories):
        actives = [self._annonce(comptes, categories, a, Annonce.Statut.ACTIVE) for a in ANNONCES]
        for ligne in EN_ATTENTE_MODERATION:
            self._annonce(comptes, categories, ligne, Annonce.Statut.EN_ATTENTE_MODERATION)
        return actives

    def _commande_payee(self, acheteur, annonce):
        commande, _ = creer_commande(
            acheteur=acheteur,
            donnees={
                "annonce_id": annonce.id,
                "mode_paiement": Commande.ModePaiement.MOBILE_MONEY,
                "mode_remise": Commande.ModeRemise.MAIN_PROPRE,
                "ville": annonce.ville, "quartier": annonce.quartier or "Centre",
                "repere": "Devant la pharmacie", "telephone_contact": acheteur.telephone,
            },
        )
        tentative = initier_paiement(
            commande=commande, telephone=acheteur.telephone, operateur="mtn"
        )
        passerelle = PasserelleSimulee()
        passerelle.simuler(tentative.reference, "succes")
        appliquer_resultat(passerelle.verifier_statut(tentative.reference))
        commande.refresh_from_db()
        return commande

    def _commandes(self, comptes, annonces):
        a1, a2, a3 = comptes["acheteurs"]
        S = Commande.Statut

        # En attente de la réponse du vendeur.
        self._commande_payee(a1, annonces[2])
        # Acceptée : code de remise visible par l'acheteur.
        commande = self._commande_payee(a2, annonces[5])
        transitionner(commande, S.ACCEPTEE, commande.vendeur)
        # Livrée : l'acheteur peut confirmer ou ouvrir un litige.
        commande = self._commande_payee(a3, annonces[8])
        transitionner(commande, S.ACCEPTEE, commande.vendeur)
        transitionner(commande, S.LIVREE, commande.vendeur, "Remise avec code confirmée.")
        # Terminées avec avis : argent reversé, notes des vendeurs.
        for acheteur, annonce, note, texte in (
            (a1, annonces[3], 5, "Sac magnifique, vendeuse très sérieuse."),
            (a2, annonces[7], 4, "Ventilateur conforme, remise rapide."),
            (a3, annonces[10], 5, "Parfait, je recommande."),
        ):
            commande = self._commande_payee(acheteur, annonce)
            transitionner(commande, S.ACCEPTEE, commande.vendeur)
            transitionner(commande, S.LIVREE, commande.vendeur, "Remise avec code confirmée.")
            transitionner(commande, S.TERMINEE, acheteur)
            # La transition écrit en base : on relit le statut à jour.
            commande.refresh_from_db()
            laisser_avis(commande=commande, acheteur=acheteur, note=note, commentaire=texte)
        # Annulée par l'acheteur avant acceptation : remboursée.
        commande = self._commande_payee(a1, annonces[13])
        transitionner(commande, S.ANNULEE, a1, "Je me suis trompé de pointure.")
        # En litige : à arbitrer par le modérateur.
        commande = self._commande_payee(a2, annonces[11])
        transitionner(commande, S.ACCEPTEE, commande.vendeur)
        transitionner(commande, S.LIVREE, commande.vendeur, "Remise avec code confirmée.")
        ouvrir_litige(
            commande=commande, acheteur=a2, motif="non_conforme",
            description="L'ordinateur ne démarre pas alors que l'annonce le disait fonctionnel.",
        )
        # Signalement ouvert dans la file de modération.
        signaler(
            auteur=a3, type_="annonce", cible_id=annonces[0].id,
            motif="Prix anormalement bas", description="Possible arnaque.",
        )

    def _executer_sequestre(self):
        """Ce que fait le worker : envoyer reversements et remboursements."""
        for mouvement_id in MouvementSequestre.objects.filter(
            statut=MouvementSequestre.Statut.EN_ATTENTE, tentatives=0
        ).values_list("id", flat=True):
            sequestre.executer_mouvement(mouvement_id)
        sequestre.suivre_sequestre()

    def _resume(self, mot_de_passe):
        lignes = [
            "Données de démonstration créées.",
            "",
            "Comptes (identifiant = téléphone) :",
            f"  administrateur : {ADMIN[1]}",
            f"  modérateur     : {MODERATEUR[1]}",
            "  vendeurs       : " + ", ".join(t for _, t in VENDEURS),
            "  acheteurs      : " + ", ".join(t for _, t in ACHETEURS),
            f"Mot de passe commun : {mot_de_passe}",
            "",
            "Commandes : en attente du vendeur, acceptée, livrée, 3 terminées avec avis,",
            "une annulée (remboursée), une en litige. Un signalement ouvert,",
            "deux annonces en attente de modération.",
        ]
        self.stdout.write(self.style.SUCCESS("\n".join(lignes)))
