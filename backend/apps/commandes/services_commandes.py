"""Services transactionnels de création de commande."""
import secrets
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, NotFound, ValidationError

from apps.catalogue.models import Annonce
from config.money import fcfa

from .models import CodePromo, Commande, Livraison, Paiement
from .services import commission_alimma, frais_livraison


class ConflitCommande(APIException):
    """Empêche la commande d'une annonce devenue indisponible entre deux achats."""

    status_code = 409
    default_code = "CONFLICT"
    default_detail = "Cette annonce n'est plus disponible à la commande."


def _generer_qr_code():
    """Produit un identifiant opaque de livraison sous la limite de 64 caractères."""
    return secrets.token_urlsafe(32)


def _appliquer_promotion(code, vendeur, montant_produit):
    """Retourne la réduction FCFA, le code appliqué et un éventuel message."""
    if not code:
        return 0, None, None

    try:
        promo = CodePromo.objects.select_for_update().get(code__iexact=code)
    except CodePromo.DoesNotExist:
        return 0, None, "Le code promo est invalide et a été ignoré."

    maintenant = timezone.now()
    invalide = (
        not promo.est_actif
        or promo.date_debut > maintenant
        or promo.date_fin < maintenant
        or (promo.usage_max is not None and promo.usage_actuel >= promo.usage_max)
        or (promo.type == CodePromo.Type.BOUTIQUE and promo.vendeur_id != vendeur.id)
    )
    if invalide:
        return 0, None, "Le code promo n'est plus applicable et a été ignoré."

    if promo.reduction_pct is not None:
        reduction = fcfa(Decimal(montant_produit) * promo.reduction_pct / Decimal("100"))
    elif promo.reduction_montant is not None:
        reduction = fcfa(promo.reduction_montant)
    else:
        return (
            0,
            None,
            "Le code promo ne contient aucune réduction et a été ignoré.",
        )

    promo.usage_actuel += 1
    promo.save(update_fields=["usage_actuel"])
    # Une promotion ne peut jamais dépasser le prix brut de l'article.
    return min(reduction, montant_produit), promo, None


def creer_commande(*, acheteur, donnees):
    """Crée atomiquement une commande directe, son paiement et sa livraison.

    L'annonce est verrouillée avant toute écriture. Deux transactions qui la
    ciblent ne peuvent donc pas confirmer le même article simultanément.
    """
    with transaction.atomic():
        try:
            annonce = Annonce.objects.select_for_update().get(pk=donnees["annonce_id"])
        except Annonce.DoesNotExist as exc:
            raise NotFound("Cette annonce n'existe pas.") from exc

        if annonce.statut != Annonce.Statut.ACTIVE or annonce.quantite_disponible < 1:
            raise ConflitCommande()
        if annonce.vendeur_id == acheteur.id:
            raise ValidationError("Vous ne pouvez pas commander votre propre annonce.")

        # Une commande porte toujours sur un seul exemplaire : le stock de
        # l'annonce baisse d'une unité, sans multiplication du prix.
        montant_produit = fcfa(annonce.prix)
        montant_reduction, code_promo, message = _appliquer_promotion(
            donnees.get("code_promo"), annonce.vendeur, montant_produit
        )
        frais = fcfa(frais_livraison())
        montant_total = montant_produit - montant_reduction + frais
        commande = Commande.objects.create(
            acheteur=acheteur,
            annonce=annonce,
            vendeur=annonce.vendeur,
            quantite=1,
            montant_produit=montant_produit,
            montant_reduction=montant_reduction,
            frais_livraison=frais,
            montant_total=montant_total,
            commission_alimma=commission_alimma(
                montant_produit - montant_reduction, montant_total
            ),
            code_promo=code_promo,
            mode_paiement=donnees["mode_paiement"],
            statut=(
                Commande.Statut.ATTENTE_PAIEMENT
                if donnees["mode_paiement"] == Commande.ModePaiement.MOBILE_MONEY
                else Commande.Statut.ATTENTE_VENDEUR
            ),
            mode_remise=donnees["mode_remise"],
            ville=donnees["ville"],
            quartier=donnees["quartier"],
            repere=donnees["repere"],
            latitude=donnees.get("latitude"),
            longitude=donnees.get("longitude"),
            telephone_contact=donnees["telephone_contact"],
        )
        Paiement.objects.create(
            commande=commande,
            methode=donnees["mode_paiement"],
            operateur=donnees.get("operateur"),
            montant=commande.montant_total,
            statut=Paiement.Statut.EN_ATTENTE,
            # Seul le Mobile Money a un délai de paiement : en paiement à la
            # livraison, l'acheteur paie en espèces au moment de la remise.
            expire_at=(
                commande.created_at
                + timedelta(minutes=settings.PAIEMENT_EXPIRATION_MINUTES)
                if donnees["mode_paiement"] == Commande.ModePaiement.MOBILE_MONEY
                else None
            ),
        )
        Livraison.objects.create(commande=commande, qr_code=_generer_qr_code())

        # Chaque commande engage un exemplaire. Le dernier exemplaire retire
        # l'annonce du catalogue jusqu'à l'issue des commandes en cours.
        annonce.quantite_disponible -= 1
        if annonce.quantite_disponible == 0:
            annonce.statut = Annonce.Statut.RESERVEE
        annonce.save(update_fields=["quantite_disponible", "statut", "updated_at"])

    return commande, message


class RemiseBloquee(APIException):
    """Trop de codes faux : la remise est bloquée un moment (anti-devinette)."""

    status_code = 409
    default_code = "HANDOVER_LOCKED"
    default_detail = "Trop de codes incorrects. Réessayez dans une heure."


REMISE_ESSAIS_MAX = 5
REMISE_BLOCAGE_SECONDES = 60 * 60


def remettre(*, commande, acteur, code):
    """Le vendeur (ou le livreur) déclare la remise avec le code de l'acheteur.

    Le code n'a que 10 000 valeurs : après 5 codes faux, la remise de cette
    commande est bloquée une heure. Le bon code fait passer la commande
    « livree » (fenêtre de 72 h pour confirmer ou ouvrir un litige).
    """
    from .etats import TransitionInvalide, _role_transition, transitionner

    if _role_transition(commande, acteur) not in {"vendeur", "livreur"}:
        raise TransitionInvalide()
    if commande.statut not in (Commande.Statut.ACCEPTEE, Commande.Statut.EXPEDIEE):
        raise TransitionInvalide()
    cle = f"commande:remise:essais:{commande.id}"
    essais = cache.get(cle, 0)
    if essais >= REMISE_ESSAIS_MAX:
        raise RemiseBloquee()
    attendu = commande.code_remise or ""
    if not attendu or not secrets.compare_digest(attendu, code):
        cache.set(cle, essais + 1, timeout=REMISE_BLOCAGE_SECONDES)
        raise ValidationError({"code_remise": ["Code de remise incorrect."]})
    cache.delete(cle)
    return transitionner(commande, Commande.Statut.LIVREE, acteur, "Remise avec code confirmée.")
