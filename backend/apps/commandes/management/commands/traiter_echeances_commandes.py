"""Applique les échéances des commandes.

- paiement non reçu à temps          → annulée ;
- vendeur sans réponse en 24 h       → annulée ;
- livrée depuis 72 h sans litige     → terminée (l'argent est libéré, B2).
"""
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db.models import OuterRef, Subquery
from django.utils import timezone

from apps.commandes.etats import TransitionInvalide, transitionner
from apps.commandes.models import Commande, HistoriqueStatutCommande


class Command(BaseCommand):
    """Commande idempotente à déclencher périodiquement par le futur worker A6."""

    help = "Annule ou termine les commandes dont une échéance métier est dépassée."

    def handle(self, *args, **options):
        """Traite les deux délais en s'appuyant sur la machine d'états."""
        maintenant = timezone.now()
        regles = (
            # Même délai que celui affiché à l'acheteur (Paiement.expire_at).
            (
                Commande.Statut.ATTENTE_PAIEMENT,
                timedelta(minutes=settings.PAIEMENT_EXPIRATION_MINUTES),
                "Paiement expiré.",
            ),
            (Commande.Statut.ATTENTE_VENDEUR, timedelta(hours=24), "Réponse vendeur expirée."),
        )
        total = 0
        for statut, delai, motif in regles:
            commandes = Commande.objects.filter(
                statut=statut,
                created_at__lt=maintenant - delai,
            )
            for commande in commandes.iterator():
                try:
                    transitionner(commande, Commande.Statut.ANNULEE, None, motif)
                except TransitionInvalide:
                    # Une autre tâche a déjà traité la commande : l'opération
                    # reste idempotente et le prochain passage ne la reverra pas.
                    continue
                total += 1

        # Livrée sans litige pendant le délai de confirmation : la commande est
        # terminée pour l'acheteur, ce qui libère l'argent pour le vendeur.
        # On part de la date réelle de livraison, lue dans l'historique.
        livree_at = (
            HistoriqueStatutCommande.objects.filter(
                commande_id=OuterRef("pk"), nouveau_statut=Commande.Statut.LIVREE
            )
            .order_by("-created_at")
            .values("created_at")[:1]
        )
        limite = maintenant - timedelta(hours=settings.SEQUESTRE_DELAI_CONFIRMATION_HEURES)
        a_terminer = Commande.objects.filter(statut=Commande.Statut.LIVREE).annotate(
            livree_at=Subquery(livree_at)
        ).filter(livree_at__lt=limite)
        for commande in a_terminer.iterator():
            try:
                transitionner(
                    commande,
                    Commande.Statut.TERMINEE,
                    None,
                    "Réception confirmée automatiquement (aucun litige ouvert).",
                )
            except TransitionInvalide:
                # Litige ouvert entre-temps : surtout ne rien libérer.
                continue
            total += 1
        self.stdout.write(self.style.SUCCESS(f"{total} commande(s) à échéance traitée(s)."))
