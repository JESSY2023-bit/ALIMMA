"""Prépare le paiement Mobile Money : passerelle utilisée et heure limite."""
from django.db import migrations, models


class Migration(migrations.Migration):
    """Ajoute ``paiements.passerelle`` et ``paiements.expire_at``.

    Les paiements Mobile Money déjà en attente reçoivent l'échéance par défaut
    de 15 minutes après la création de leur commande, comme les nouveaux.
    """

    dependencies = [
        ("commandes", "0006_montants_fcfa_traceables"),
    ]

    operations = [
        migrations.AddField(
            model_name="paiement",
            name="expire_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="paiement",
            name="passerelle",
            field=models.CharField(blank=True, max_length=30, null=True),
        ),
        migrations.RunSQL(
            """
            UPDATE paiements p
               SET expire_at = c.created_at + INTERVAL '15 minutes'
              FROM commandes c
             WHERE c.id = p.commande_id
               AND p.methode = 'mobile_money'
               AND p.statut = 'en_attente';
            """,
            migrations.RunSQL.noop,
        ),
    ]
