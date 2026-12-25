"""Modèles utilisateurs conformes au schéma PostgreSQL ALIMMA."""
import secrets
import string
from decimal import Decimal

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.hashers import check_password, make_password
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


def generate_referral_code():
    """Génère un code de parrainage aléatoire de douze caractères."""
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(12))


class RoleUtilisateurField(models.CharField):
    """Champ PostgreSQL reposant sur l'énumération ``role_utilisateur``."""

    def db_type(self, connection):
        """Préserve le type enum PostgreSQL défini dans ``schema.sql``."""
        return "role_utilisateur"


class UtilisateurManager(BaseUserManager):
    """Manager dont l'identifiant principal est le téléphone."""

    def _new_referral_code(self):
        """Produit un code qui n'existe pas encore en base."""
        while True:
            code = generate_referral_code()
            if not self.filter(code_parrainage=code).exists():
                return code

    def create_user(self, telephone, password=None, **extra_fields):
        """Crée un utilisateur avec un mot de passe bcrypt et un code unique."""
        if not telephone:
            raise ValueError("Le téléphone est obligatoire.")
        if not password:
            raise ValueError("Le mot de passe est obligatoire.")
        if extra_fields.get("email"):
            extra_fields["email"] = self.normalize_email(extra_fields["email"])
        extra_fields.setdefault("role", Utilisateur.Role.UTILISATEUR)
        # Les appels directs au manager servent aux comptes opérateur, aux
        # scripts et aux fixtures historiques : ils sont déjà vérifiés hors du
        # parcours public. L'inscription API force explicitement False.
        extra_fields.setdefault("telephone_verifie", True)
        extra_fields.setdefault("code_parrainage", self._new_referral_code())
        utilisateur = self.model(telephone=telephone, **extra_fields)
        utilisateur.set_password(password)
        utilisateur.save(using=self._db)
        return utilisateur

    def create_superuser(self, telephone, password=None, **extra_fields):
        """Crée un administrateur compatible avec les commandes Django."""
        extra_fields["role"] = Utilisateur.Role.ADMINISTRATEUR
        extra_fields["est_actif"] = True
        return self.create_user(telephone, password, **extra_fields)


class Utilisateur(models.Model):
    """Compte ALIMMA authentifié avec le téléphone comme identifiant."""

    class Role(models.TextChoices):
        UTILISATEUR = "utilisateur", "Utilisateur"
        VENDEUR_PRO = "vendeur_pro", "Vendeur pro"
        MODERATEUR = "moderateur", "Modérateur"
        LIVREUR = "livreur", "Livreur"
        ADMINISTRATEUR = "administrateur", "Administrateur"

    class Langue(models.TextChoices):
        """Langues actuellement disponibles pour les messages transactionnels."""

        FRANCAIS = "fr", "Français"
        ANGLAIS = "en", "English"

    nom = models.CharField(max_length=150)
    email = models.EmailField(max_length=255, unique=True, null=True, blank=True)
    telephone = models.CharField(max_length=20, unique=True)
    password_hash = models.CharField(max_length=255)
    role = RoleUtilisateurField(
        max_length=20,
        choices=Role.choices,
        default=Role.UTILISATEUR,
    )
    langue = models.CharField(max_length=2, choices=Langue.choices, default=Langue.FRANCAIS)
    photo_url = models.TextField(null=True, blank=True)
    note_moyenne = models.DecimalField(
        max_digits=2, decimal_places=1, default=Decimal("0.0"),
        validators=[MinValueValidator(0), MaxValueValidator(5)],
    )
    nb_avis = models.IntegerField(default=0)
    points_parrainage = models.IntegerField(default=0)
    code_parrainage = models.CharField(
        max_length=12,
        unique=True,
        default=generate_referral_code,
    )
    parraine_par = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.DO_NOTHING,
        related_name="filleuls",
    )
    deux_fa_active = models.BooleanField(default=False)
    telephone_verifie = models.BooleanField(default=False)
    est_actif = models.BooleanField(default=True)
    derniere_connexion = models.DateTimeField(null=True, blank=True)
    date_inscription = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "telephone"
    REQUIRED_FIELDS = ["nom"]
    objects = UtilisateurManager()

    class Meta:
        db_table = "utilisateurs"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(note_moyenne__gte=0, note_moyenne__lte=5),
                name="utilisateurs_note_moyenne_entre_0_et_5",
            )
        ]

    def __str__(self):
        return self.telephone

    @property
    def is_active(self):
        """Expose le nom attendu par Django sans ajouter de colonne au schéma."""
        return self.est_actif

    @property
    def is_staff(self):
        """Donne accès à l'administration Django aux administrateurs seuls."""
        return self.role == self.Role.ADMINISTRATEUR

    @property
    def is_superuser(self):
        """Aligne les droits Django sur le rôle métier administrateur."""
        return self.role == self.Role.ADMINISTRATEUR

    @property
    def is_authenticated(self):
        """Indique à Django REST Framework qu'il s'agit d'un compte réel."""
        return True

    @property
    def is_anonymous(self):
        """Distingue toujours un utilisateur enregistré d'AnonymousUser."""
        return False

    def get_username(self):
        """Retourne l'identifiant de connexion retenu par l'application."""
        return self.telephone

    def set_password(self, raw_password):
        """Stocke uniquement un hash bcrypt dans ``password_hash``."""
        self.password_hash = make_password(raw_password)

    def check_password(self, raw_password):
        """Vérifie un mot de passe sans jamais exposer le hash."""
        return check_password(raw_password, self.password_hash)

    def has_perm(self, perm, obj=None):
        """Délègue les permissions globales Django au rôle administrateur."""
        return self.is_superuser

    def has_module_perms(self, app_label):
        """Autorise l'accès aux modules Django aux seuls administrateurs."""
        return self.is_superuser


class Parrainage(models.Model):
    """Lien de parrainage appliqué lors de l'inscription d'un filleul."""

    parrain = models.ForeignKey(
        Utilisateur,
        on_delete=models.DO_NOTHING,
        related_name="parrainages",
    )
    filleul = models.OneToOneField(
        Utilisateur,
        on_delete=models.DO_NOTHING,
        related_name="parrainage_recu",
    )
    recompense_utilisee = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "parrainages"


class ProfilVendeurPro(models.Model):
    """Extension un-à-un conservant l'historique commercial d'un vendeur pro."""

    utilisateur = models.OneToOneField(
        Utilisateur,
        primary_key=True,
        on_delete=models.DO_NOTHING,
        related_name="profil_vendeur_pro",
    )
    siret_niu = models.CharField(max_length=50, null=True, blank=True)
    nom_boutique = models.CharField(max_length=150)
    logo_url = models.TextField(null=True, blank=True)
    banniere_url = models.TextField(null=True, blank=True)
    description_boutique = models.TextField(null=True, blank=True)
    nb_ventes_total = models.IntegerField(default=0)
    est_certifie = models.BooleanField(default=False)
    date_activation = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "profils_vendeur_pro"


class ProfilLivreur(models.Model):
    """Extension un-à-un des informations opérationnelles d'un livreur."""

    class StatutDisponibilite(models.TextChoices):
        """Valeurs autorisées par la contrainte SQL de disponibilité."""

        DISPONIBLE = "disponible", "Disponible"
        EN_TOURNEE = "en_tournee", "En tournée"
        HORS_LIGNE = "hors_ligne", "Hors ligne"

    utilisateur = models.OneToOneField(
        Utilisateur,
        primary_key=True,
        on_delete=models.DO_NOTHING,
        related_name="profil_livreur",
    )
    vehicule_info = models.CharField(max_length=100, null=True, blank=True)
    zone_geographique = models.CharField(max_length=150, null=True, blank=True)
    statut_disponibilite = models.CharField(
        max_length=20,
        choices=StatutDisponibilite.choices,
        default=StatutDisponibilite.DISPONIBLE,
    )

    class Meta:
        db_table = "profils_livreur"


class Abonnement(models.Model):
    """Un compte suit un vendeur (table ``follows`` du schéma de référence)."""

    suiveur = models.ForeignKey(
        Utilisateur, on_delete=models.CASCADE, related_name="abonnements"
    )
    vendeur = models.ForeignKey(Utilisateur, on_delete=models.CASCADE, related_name="abonnes")
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "follows"
        constraints = [
            models.UniqueConstraint(fields=["suiveur", "vendeur"], name="follow_unique"),
        ]
        indexes = [models.Index(fields=["vendeur"], name="idx_follows_vendeur")]
