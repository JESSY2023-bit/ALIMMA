"""Ajoute le stock d'exemplaires disponibles d'une annonce."""
from django.db import migrations, models


def initialiser_stock(apps, schema_editor):
    """Aligne le stock des annonces existantes sur leur statut.

    Une annonce réservée ou vendue a déjà engagé son unique exemplaire : son
    stock part de zéro. Les autres conservent l'exemplaire par défaut.
    """
    Annonce = apps.get_model("catalogue", "Annonce")
    Annonce.objects.filter(statut__in=["reservee", "vendue"]).update(quantite_disponible=0)


class Migration(migrations.Migration):
    """Colonne ``quantite_disponible`` avec défaut SQL et contrainte de positivité."""

    dependencies = [("catalogue", "0007_annonce_reservee")]

    operations = [
        migrations.AddField(
            model_name="annonce",
            name="quantite_disponible",
            field=models.IntegerField(db_default=1, default=1),
        ),
        migrations.AddConstraint(
            model_name="annonce",
            constraint=models.CheckConstraint(
                condition=models.Q(quantite_disponible__gte=0),
                name="annonces_quantite_disponible_positive",
            ),
        ),
        migrations.RunPython(initialiser_stock, migrations.RunPython.noop),
    ]
