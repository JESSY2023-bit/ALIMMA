"""Modèles de catégories et d'annonces conformes au schéma PostgreSQL ALIMMA."""
from decimal import Decimal

from django.db import models
from django.db.models.functions import Now
from django.contrib.postgres.indexes import GinIndex, GistIndex
from django.utils import timezone


class TypeVenteField(models.CharField):
    """Champ lié au type PostgreSQL ``type_vente`` du schéma de référence."""

    def db_type(self, connection):
        """Empêche Django de remplacer l'enum PostgreSQL par un varchar."""
        return "type_vente"


class EtatProduitField(models.CharField):
    """Champ lié au type PostgreSQL ``etat_produit`` du schéma de référence."""

    def db_type(self, connection):
        """Préserve le type enum PostgreSQL lors des migrations."""
        return "etat_produit"


class StatutAnnonceField(models.CharField):
    """Champ lié au type PostgreSQL ``statut_annonce`` du schéma de référence."""

    def db_type(self, connection):
        """Préserve le type enum PostgreSQL lors des migrations."""
        return "statut_annonce"


class GeographyPointField(models.Field):
    """Champ PostGIS léger stockant exactement ``GEOGRAPHY(POINT, 4326)``.

    Le projet ne dépend pas de GeoDjango/GDAL : les écritures utilisent le WKT
    standard ``SRID=4326;POINT(longitude latitude)`` et PostGIS fait le reste.
    """

    def db_type(self, connection):
        """Déclare le type géographique imposé par l'US et l'index GiST."""
        return "geography(POINT,4326)"

    def get_internal_type(self):
        """Utilise les conversions de valeur textuelle de Django."""
        return "TextField"


class Categorie(models.Model):
    """Catégorie d'une annonce, éventuellement rattachée à une catégorie parente."""

    nom = models.CharField(max_length=100)
    slug = models.CharField(max_length=120, unique=True)
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.DO_NOTHING,
        related_name="enfants",
    )
    icone_url = models.TextField(null=True, blank=True)
    ordre_affichage = models.IntegerField(default=0)

    class Meta:
        db_table = "categories"
        indexes = [models.Index(fields=["parent"], name="idx_categories_parent")]


class Annonce(models.Model):
    """Annonce publiée par un utilisateur dans une catégorie du catalogue."""

    class TypeVente(models.TextChoices):
        FIXE = "fixe", "Fixe"
        ENCHERE = "enchere", "Enchère"

    class Etat(models.TextChoices):
        NEUF = "neuf", "Neuf"
        OCCASION = "occasion", "Occasion"

    class Statut(models.TextChoices):
        EN_ATTENTE_MODERATION = "en_attente_moderation", "En attente de modération"
        ACTIVE = "active", "Active"
        RESERVEE = "reservee", "Réservée"
        EN_PAUSE = "en_pause", "En pause"
        REJETEE = "rejetee", "Rejetée"
        VENDUE = "vendue", "Vendue"
        EXPIREE = "expiree", "Expirée"

    vendeur = models.ForeignKey(
        "accounts.Utilisateur",
        on_delete=models.DO_NOTHING,
        related_name="annonces",
    )
    categorie = models.ForeignKey(
        Categorie,
        on_delete=models.DO_NOTHING,
        related_name="annonces",
    )
    titre = models.CharField(max_length=200)
    description = models.TextField()
    prix = models.DecimalField(max_digits=12, decimal_places=2)
    type_vente = TypeVenteField(
        max_length=10,
        choices=TypeVente.choices,
        default=TypeVente.FIXE,
    )
    etat = EtatProduitField(
        max_length=10,
        choices=Etat.choices,
        default=Etat.OCCASION,
    )
    ville = models.CharField(max_length=100)
    quartier = models.CharField(max_length=100, null=True, blank=True)
    latitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        null=True,
        blank=True,
    )
    longitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        null=True,
        blank=True,
    )
    # La géographie reste nullable : une annonce peut être publiée sans position.
    localisation = GeographyPointField(null=True, blank=True)
    statut = StatutAnnonceField(
        max_length=25,
        choices=Statut.choices,
        default=Statut.EN_ATTENTE_MODERATION,
    )
    # Exemplaires encore achetables. Une commande en retire un, une annulation
    # le rend ; à zéro, l'annonce est réservée jusqu'à l'issue des commandes.
    quantite_disponible = models.IntegerField(default=1, db_default=1)
    nb_vues = models.IntegerField(default=0)
    date_publication = models.DateTimeField(null=True, blank=True)
    date_expiration = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "annonces"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(prix__gte=Decimal("0")),
                name="annonces_prix_positif",
            ),
            models.CheckConstraint(
                condition=models.Q(quantite_disponible__gte=0),
                name="annonces_quantite_disponible_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["vendeur"], name="idx_annonces_vendeur"),
            models.Index(fields=["categorie"], name="idx_annonces_categorie"),
            models.Index(fields=["statut"], name="idx_annonces_statut"),
            # La liste publique exécute systématiquement ce filtre et ce tri.
            # Cet index évite un tri coûteux lorsque le catalogue grandit.
            models.Index(
                fields=["statut", "-date_publication"],
                name="idx_ann_statut_pub",
            ),
            models.Index(
                fields=["latitude", "longitude"],
                name="idx_annonces_coordinates",
            ),
            # La recherche floue couvre aussi les descriptions de produits.
            GinIndex(fields=["description"], name="idx_ann_desc_trgm", opclasses=["gin_trgm_ops"]),
            GistIndex(fields=["localisation"], name="idx_annonces_localisation_gist"),
        ]


class AnnonceImage(models.Model):
    """Image stockée d'une annonce, avec l'ordre explicite demandé par le contrat."""

    annonce = models.ForeignKey(
        Annonce,
        on_delete=models.CASCADE,
        related_name="images",
    )
    url = models.TextField()
    # Vignette 400 px (B8) pour les listes ; vide pour les images plus
    # anciennes : l'API renvoie alors l'image normale.
    url_vignette = models.TextField(null=True, blank=True)
    ordre = models.SmallIntegerField(default=0)

    class Meta:
        db_table = "annonce_images"
        indexes = [models.Index(fields=["annonce"], name="idx_annonce_images_annonce")]
        ordering = ("ordre", "id")


class Favori(models.Model):
    """Annonce mise de côté par un utilisateur (D3) ; une seule fois par annonce."""

    utilisateur = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.CASCADE, related_name="favoris"
    )
    annonce = models.ForeignKey(Annonce, on_delete=models.CASCADE, related_name="favoris")
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "favoris"
        constraints = [
            models.UniqueConstraint(fields=["utilisateur", "annonce"], name="favori_unique"),
        ]
        indexes = [
            models.Index(fields=["utilisateur", "-created_at"], name="idx_favoris_utilisateur")
        ]
