"""Modèles des litiges : le dossier et ses pièces (photos).

Un litige est ouvert par l'acheteur après la livraison. Tant qu'il n'est pas
tranché, la commande reste « litige » et l'argent reste bloqué au séquestre.
"""
from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


class Litige(models.Model):
    """Dossier d'un litige sur une commande (au plus un par commande)."""

    class Motif(models.TextChoices):
        NON_RECU = "non_recu", "Article non reçu"
        NON_CONFORME = "non_conforme", "Article non conforme à l'annonce"
        ENDOMMAGE = "endommage", "Article endommagé"
        AUTRE = "autre", "Autre"

    class Statut(models.TextChoices):
        OUVERT = "ouvert", "Ouvert (attente de la réponse du vendeur)"
        EN_EXAMEN = "en_examen", "En examen par la modération"
        RESOLU_VENDEUR = "resolu_vendeur", "Tranché pour le vendeur"
        RESOLU_ACHETEUR = "resolu_acheteur", "Tranché pour l'acheteur"
        RESOLU_PARTIEL = "resolu_partiel", "Remboursement partiel"

    STATUTS_OUVERTS = (Statut.OUVERT, Statut.EN_EXAMEN)

    # OneToOne : une commande n'a jamais deux litiges (garanti par la base).
    commande = models.OneToOneField(
        "commandes.Commande", on_delete=models.PROTECT, related_name="litige"
    )
    ouvert_par = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.PROTECT, related_name="litiges_ouverts"
    )
    motif = models.CharField(max_length=20, choices=Motif.choices)
    description = models.TextField()
    statut = models.CharField(max_length=20, choices=Statut.choices, default=Statut.OUVERT)
    # Réponse unique du vendeur, à donner avant ``date_limite_reponse``.
    reponse_vendeur = models.TextField(null=True, blank=True)
    reponse_at = models.DateTimeField(null=True, blank=True)
    date_limite_reponse = models.DateTimeField()
    # Décision de la modération.
    moderateur = models.ForeignKey(
        "accounts.Utilisateur",
        on_delete=models.PROTECT,
        related_name="litiges_tranches",
        null=True,
        blank=True,
    )
    decision_motif = models.TextField(null=True, blank=True)
    montant_rembourse = models.PositiveBigIntegerField(null=True, blank=True)
    resolu_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())
    updated_at = models.DateTimeField(auto_now=True, db_default=Now())

    class Meta:
        db_table = "litiges"
        indexes = [models.Index(fields=["statut", "created_at"], name="idx_litiges_file")]

    @property
    def est_ouvert(self):
        """Vrai tant que la modération n'a pas tranché."""
        return self.statut in self.STATUTS_OUVERTS


class PieceLitige(models.Model):
    """Photo apportée au dossier par l'acheteur ou le vendeur (5 max chacun)."""

    litige = models.ForeignKey(Litige, on_delete=models.CASCADE, related_name="pieces")
    auteur = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.PROTECT, related_name="pieces_litiges"
    )
    url = models.TextField()
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "pieces_litiges"
        ordering = ("created_at", "id")
