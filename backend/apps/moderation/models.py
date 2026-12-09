"""Modèles de modération : les signalements des utilisateurs (B5).

Les décisions elles-mêmes sont tracées dans ``administration.JournalModeration``.
"""
from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


class TypeSignalementField(models.CharField):
    """Champ lié au type PostgreSQL ``type_signalement`` (docs/schema.sql)."""

    def db_type(self, connection):
        return "type_signalement"


class StatutSignalementField(models.CharField):
    """Champ lié au type PostgreSQL ``statut_signalement`` (docs/schema.sql)."""

    def db_type(self, connection):
        return "statut_signalement"


class Signalement(models.Model):
    """Signalement d'une annonce, d'un compte ou d'un avis par un utilisateur."""

    class Type(models.TextChoices):
        ANNONCE = "annonce", "Annonce"
        UTILISATEUR = "utilisateur", "Utilisateur"
        AVIS = "avis", "Avis"
        # Prévu par le schéma pour les commentaires publics (pas encore codés).
        COMMENTAIRE = "commentaire", "Commentaire"

    class Statut(models.TextChoices):
        OUVERT = "ouvert", "Ouvert"
        EN_COURS = "en_cours", "En cours"
        TRAITE = "traite", "Traité (mesure prise)"
        REJETE = "rejete", "Classé sans suite"

    STATUTS_OUVERTS = (Statut.OUVERT, Statut.EN_COURS)

    type = TypeSignalementField(max_length=20, choices=Type.choices)
    cible_id = models.BigIntegerField()
    signale_par = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.PROTECT, related_name="signalements_emis"
    )
    motif = models.CharField(max_length=150)
    description = models.TextField(null=True, blank=True)
    statut = StatutSignalementField(
        max_length=20, choices=Statut.choices, default=Statut.OUVERT
    )
    traite_par = models.ForeignKey(
        "accounts.Utilisateur",
        on_delete=models.PROTECT,
        related_name="signalements_traites",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())
    traite_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "signalements"
        indexes = [models.Index(fields=["statut"], name="idx_signalements_statut")]
        constraints = [
            # Un seul signalement ouvert par personne et par cible : pas de
            # gonflement artificiel de la file de modération.
            models.UniqueConstraint(
                fields=["signale_par", "type", "cible_id"],
                condition=models.Q(statut__in=("ouvert", "en_cours")),
                name="signalement_ouvert_unique",
            ),
        ]
