"""Avis laissé par un acheteur sur le vendeur, après une commande terminée."""
from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


class Avis(models.Model):
    """Note de 1 à 5 et commentaire facultatif ; un seul avis par commande."""

    commande = models.ForeignKey(
        "commandes.Commande", on_delete=models.PROTECT, related_name="avis"
    )
    auteur = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.PROTECT, related_name="avis_donnes"
    )
    vendeur = models.ForeignKey(
        "accounts.Utilisateur", on_delete=models.PROTECT, related_name="avis_recus"
    )
    note = models.PositiveSmallIntegerField()
    commentaire = models.CharField(max_length=500, null=True, blank=True)
    # Masqué par la modération (suite à un signalement) : n'apparaît plus et
    # ne compte plus dans la note moyenne du vendeur.
    masque = models.BooleanField(default=False, db_default=False)
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "avis"
        indexes = [models.Index(fields=["vendeur", "-created_at"], name="idx_avis_vendeur")]
        constraints = [
            models.UniqueConstraint(fields=["commande", "auteur"], name="avis_un_par_commande"),
            models.CheckConstraint(
                condition=models.Q(note__gte=1, note__lte=5), name="avis_note_entre_1_et_5"
            ),
        ]
