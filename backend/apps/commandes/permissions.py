"""Permissions explicites de la gestion des commandes."""
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission


class IsOrderParticipant(BasePermission):
    """Autorise uniquement l'acheteur, le vendeur ou un administrateur."""

    message = "Vous ne participez pas à cette commande."

    def has_object_permission(self, request, view, obj):
        """Autorise les deux parties de la commande et l'administration."""
        return request.user.id in (obj.acheteur_id, obj.vendeur_id) or getattr(
            request.user, "role", None
        ) == "administrateur"


class CompteGestionNonAcheteur(PermissionDenied):
    """Refus d'achat opposé aux comptes de gestion de la plateforme."""

    default_code = "STAFF_CANNOT_ORDER"
    default_detail = (
        "Les comptes modérateur et administrateur ne peuvent pas passer de commande. "
        "Utilisez un compte personnel pour acheter."
    )


class PeutAcheter(BasePermission):
    """Réserve l'achat aux comptes non chargés de la gestion de la plateforme.

    Un modérateur ou un administrateur arbitre les litiges et voit toutes les
    commandes : s'il pouvait aussi acheter, il serait juge et partie. Ces
    comptes servent donc uniquement à gérer ALIMMA.
    """

    ROLES_INTERDITS = {"moderateur", "administrateur"}

    def has_permission(self, request, view):
        """Lève une 403 au code explicite pour un compte de gestion."""
        if getattr(request.user, "role", None) in self.ROLES_INTERDITS:
            raise CompteGestionNonAcheteur()
        return True
