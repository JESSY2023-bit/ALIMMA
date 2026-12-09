"""Crée les tables des tentatives de paiement et du journal des webhooks."""
import django.db.models.deletion
import django.db.models.functions.datetime
import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('commandes', '0007_paiement_mobile_money'),
    ]

    operations = [
        migrations.CreateModel(
            name='EvenementPaiement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('fournisseur', models.CharField(max_length=30)),
                ('reference', models.CharField(blank=True, max_length=64, null=True)),
                ('evenement', models.CharField(max_length=60)),
                ('payload', models.TextField()),
                ('signature_valide', models.BooleanField()),
                ('traite_at', models.DateTimeField(blank=True, null=True)),
                ('resultat', models.CharField(blank=True, max_length=200, null=True)),
                ('created_at', models.DateTimeField(db_default=django.db.models.functions.datetime.Now(), default=django.utils.timezone.now)),
            ],
            options={
                'db_table': 'evenements_paiement',
                'ordering': ('-created_at', '-id'),
                'constraints': [models.UniqueConstraint(condition=models.Q(('signature_valide', True)), fields=('fournisseur', 'reference', 'evenement'), name='evenements_paiement_uniques')],
            },
        ),
        migrations.CreateModel(
            name='TentativePaiement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('reference', models.CharField(max_length=64, unique=True)),
                ('reference_externe', models.CharField(blank=True, max_length=100, null=True)),
                ('passerelle', models.CharField(max_length=30)),
                ('operateur', models.CharField(max_length=10)),
                ('telephone', models.CharField(max_length=20)),
                ('montant', models.PositiveBigIntegerField()),
                ('statut', models.CharField(choices=[('en_attente', "En attente de validation par l'acheteur"), ('payee', 'Payée'), ('echouee', 'Échouée'), ('expiree', 'Expirée')], default='en_attente', max_length=20)),
                ('created_at', models.DateTimeField(db_default=django.db.models.functions.datetime.Now(), default=django.utils.timezone.now)),
                ('updated_at', models.DateTimeField(auto_now=True, db_default=django.db.models.functions.datetime.Now())),
                ('paiement', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='tentatives', to='commandes.paiement')),
            ],
            options={
                'db_table': 'tentatives_paiement',
                'ordering': ('-created_at', '-id'),
                'indexes': [models.Index(fields=['paiement', 'created_at'], name='idx_tentatives_paiement')],
                'constraints': [models.CheckConstraint(condition=models.Q(('statut__in', ['en_attente', 'payee', 'echouee', 'expiree'])), name='tentatives_statut_valide')],
            },
        ),
    ]
