"""Commission ALIMMA figée sur chaque commande (B2).

Les commandes existantes reçoivent 0 : on n'applique jamais après coup une
commission que le vendeur n'a pas acceptée au moment de la vente.
"""

from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('catalogue', '0008_annonce_quantite_disponible'),
        ('commandes', '0007_paiement_mobile_money'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='commande',
            name='commission_alimma',
            field=models.PositiveBigIntegerField(db_default=0, default=0),
        ),
        migrations.AddConstraint(
            model_name='commande',
            constraint=models.CheckConstraint(condition=models.Q(('commission_alimma__lte', models.F('montant_total'))), name='commandes_commission_plafonnee'),
        ),
    ]
