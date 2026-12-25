"""Séquestre (B2) : registre MouvementSequestre et comptes de reversement.

Le trigger PostgreSQL ajouté à la fin rend le registre « en ajout seul » au
niveau de la base elle-même : aucune suppression, aucune réécriture d'une
ligne terminée, et sur une ligne en attente seuls les champs de suivi
(statut, référence externe, compteur, erreur, date de traitement) peuvent
changer. Il protège aussi contre QuerySet.update() et le SQL direct.
"""

import django.db.models.deletion
import django.db.models.functions.datetime
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


TRIGGER_SQL = """
CREATE OR REPLACE FUNCTION sequestre_ajout_seul() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'mouvements_sequestre : suppression interdite (registre en ajout seul)';
    END IF;
    IF OLD.statut <> 'en_attente' THEN
        RAISE EXCEPTION 'mouvements_sequestre : une ligne terminée ne se modifie plus';
    END IF;
    IF NEW.commande_id IS DISTINCT FROM OLD.commande_id
        OR NEW.type IS DISTINCT FROM OLD.type
        OR NEW.montant IS DISTINCT FROM OLD.montant
        OR NEW.reference IS DISTINCT FROM OLD.reference
        OR NEW.passerelle IS DISTINCT FROM OLD.passerelle
        OR NEW.tentative_paiement_id IS DISTINCT FROM OLD.tentative_paiement_id
        OR NEW.operateur IS DISTINCT FROM OLD.operateur
        OR NEW.telephone IS DISTINCT FROM OLD.telephone
        OR NEW.nom_beneficiaire IS DISTINCT FROM OLD.nom_beneficiaire
        OR NEW.motif IS DISTINCT FROM OLD.motif
        OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'mouvements_sequestre : seuls les champs de suivi sont modifiables';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sequestre_ajout_seul
    BEFORE UPDATE OR DELETE ON mouvements_sequestre
    FOR EACH ROW EXECUTE FUNCTION sequestre_ajout_seul();
"""

TRIGGER_SQL_INVERSE = """
DROP TRIGGER IF EXISTS trg_sequestre_ajout_seul ON mouvements_sequestre;
DROP FUNCTION IF EXISTS sequestre_ajout_seul();
"""


class Migration(migrations.Migration):

    dependencies = [
        ('commandes', '0008_commission_alimma'),
        ('paiements', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='CompteReversement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('operateur', models.CharField(max_length=10)),
                ('numero', models.CharField(max_length=20)),
                ('nom_titulaire', models.CharField(max_length=120)),
                ('created_at', models.DateTimeField(db_default=django.db.models.functions.datetime.Now(), default=django.utils.timezone.now)),
                ('updated_at', models.DateTimeField(auto_now=True, db_default=django.db.models.functions.datetime.Now())),
                ('utilisateur', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='compte_reversement', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'comptes_reversement',
            },
        ),
        migrations.CreateModel(
            name='MouvementSequestre',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('type', models.CharField(choices=[('blocage', 'Blocage'), ('liberation', 'Libération'), ('commission', 'Commission ALIMMA'), ('remboursement', 'Remboursement acheteur'), ('reversement', 'Reversement vendeur')], max_length=20)),
                ('montant', models.PositiveBigIntegerField()),
                ('statut', models.CharField(choices=[('en_attente', 'En attente'), ('effectue', 'Effectué'), ('echoue', 'Échoué')], max_length=20)),
                ('reference', models.CharField(max_length=64, unique=True)),
                ('reference_externe', models.CharField(blank=True, max_length=100, null=True)),
                ('passerelle', models.CharField(blank=True, max_length=30, null=True)),
                ('operateur', models.CharField(blank=True, max_length=10, null=True)),
                ('telephone', models.CharField(blank=True, max_length=20, null=True)),
                ('nom_beneficiaire', models.CharField(blank=True, max_length=120, null=True)),
                ('motif', models.CharField(blank=True, max_length=200, null=True)),
                ('tentatives', models.PositiveIntegerField(default=0)),
                ('erreur', models.CharField(blank=True, max_length=300, null=True)),
                ('traite_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(db_default=django.db.models.functions.datetime.Now(), default=django.utils.timezone.now)),
                ('commande', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='mouvements_sequestre', to='commandes.commande')),
                ('tentative_paiement', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='mouvements_sequestre', to='paiements.tentativepaiement')),
            ],
            options={
                'db_table': 'mouvements_sequestre',
                'ordering': ('created_at', 'id'),
                'indexes': [models.Index(fields=['commande', 'type'], name='idx_sequestre_commande'), models.Index(fields=['type', 'statut'], name='idx_sequestre_type_statut')],
                'constraints': [models.CheckConstraint(condition=models.Q(('montant__gt', 0)), name='sequestre_montant_positif'), models.UniqueConstraint(condition=models.Q(('type', 'blocage')), fields=('tentative_paiement',), name='sequestre_blocage_unique'), models.UniqueConstraint(condition=models.Q(('type', 'remboursement'), models.Q(('statut', 'echoue'), _negated=True)), fields=('tentative_paiement',), name='sequestre_remboursement_unique'), models.UniqueConstraint(condition=models.Q(('type', 'liberation')), fields=('commande',), name='sequestre_liberation_unique'), models.UniqueConstraint(condition=models.Q(('type', 'commission')), fields=('commande',), name='sequestre_commission_unique'), models.UniqueConstraint(condition=models.Q(('type', 'reversement'), models.Q(('statut', 'echoue'), _negated=True)), fields=('commande',), name='sequestre_reversement_unique')],
            },
        ),
        migrations.RunSQL(TRIGGER_SQL, reverse_sql=TRIGGER_SQL_INVERSE),
    ]
