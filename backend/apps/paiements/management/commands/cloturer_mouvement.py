"""Clôture manuelle d'une opération de séquestre à l'issue incertaine.

    python manage.py cloturer_mouvement REV-42-9f3a1c7e2b --statut effectue \
        --motif "Transfert po.xxx vu « complete » dans le tableau de bord Notch Pay"

À utiliser UNIQUEMENT après avoir vérifié l'opération chez la passerelle
(tableau de bord Notch Pay). « echoue » relance un nouvel essai au prochain
passage de la tâche de suivi ; « effectue » prévient le bénéficiaire.
"""
from django.core.management.base import BaseCommand, CommandError

from apps.paiements.models import MouvementSequestre
from apps.paiements.sequestre import cloturer_manuellement


class Command(BaseCommand):
    """Passe une ligne « en attente » à « effectué » ou « échoué »."""

    help = "Clôture une opération de séquestre après vérification chez la passerelle."

    def add_arguments(self, parser):
        parser.add_argument("reference", help="Référence ALIMMA de la ligne (REV-… ou RMB-…).")
        parser.add_argument(
            "--statut",
            required=True,
            choices=[MouvementSequestre.Statut.EFFECTUE, MouvementSequestre.Statut.ECHOUE],
        )
        parser.add_argument(
            "--motif", required=True, help="Ce qui a été constaté chez la passerelle."
        )

    def handle(self, *args, **options):
        try:
            mouvement = cloturer_manuellement(
                options["reference"], options["statut"], options["motif"]
            )
        except MouvementSequestre.DoesNotExist as exc:
            raise CommandError("Référence inconnue.") from exc
        except ValueError as exc:
            raise CommandError(str(exc)) from exc
        self.stdout.write(
            self.style.SUCCESS(f"{mouvement.reference} clôturée : {mouvement.statut}.")
        )
