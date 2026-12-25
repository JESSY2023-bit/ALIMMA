"""Règles métier du paiement Mobile Money d'une commande.

Trois opérations, toutes transactionnelles :

- ``initier_paiement`` : l'acheteur demande à payer ; on crée une tentative et
  la passerelle envoie l'invite USSD sur son téléphone ;
- ``appliquer_resultat`` : on reçoit l'état réel d'une tentative (webhook ou
  interrogation) et on met à jour paiement et commande en conséquence ;
- ``traiter_webhook`` : on authentifie, journalise puis applique un webhook.

Règles importantes :
- un paiement n'est confirmé que si l'état vient de la passerelle elle-même
  (GET de vérification) ET que le montant et la devise sont exactement ceux
  attendus ;
- tout est idempotent : un même webhook reçu deux fois ne fait rien de plus ;
- un échec de tentative n'annule pas la commande : l'acheteur peut relancer
  jusqu'à l'échéance (``Paiement.expire_at``). À l'échéance, la commande est
  annulée par ``traiter_echeances_commandes`` et l'annonce remise en vente ;
- tout argent réellement reçu est inscrit au séquestre (« blocage ») ; s'il
  ne peut pas servir à la commande (montant incohérent, double paiement,
  commande déjà annulée), il est remboursé automatiquement (B2).
"""
import logging
import secrets

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from apps.commandes.etats import transitionner
from apps.commandes.models import Commande, Paiement

from . import sequestre
from .models import EvenementPaiement, TentativePaiement
from .passerelles import ErreurPasserelle, obtenir_passerelle, passerelle_active

logger = logging.getLogger(__name__)

# Taille maximale du corps de webhook conservé pour l'audit (protection contre
# un corps géant envoyé volontairement pour remplir la base).
TAILLE_MAX_PAYLOAD = 20_000
# Lors du suivi par le frontend (GET toutes les 5 s), on ne réinterroge la
# passerelle qu'une fois par période, au cas où un webhook se serait perdu.
PERIODE_RELECTURE_SECONDES = 15


class PaiementNonApplicable(APIException):
    """La commande ne se paie pas (ou plus) par Mobile Money."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "PAYMENT_NOT_APPLICABLE"
    default_detail = "Cette commande n'attend pas de paiement Mobile Money."


class PaiementDejaEffectue(APIException):
    """Empêche de débiter deux fois l'acheteur pour la même commande."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "PAYMENT_ALREADY_DONE"
    default_detail = "Cette commande est déjà payée."


class PaiementExpire(APIException):
    """Le délai de paiement est dépassé : la commande va être annulée."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "PAYMENT_EXPIRED"
    default_detail = "Le délai de paiement de cette commande est dépassé."


class PasserelleIndisponible(APIException):
    """L'agrégateur n'a pas pu prendre la demande en charge."""

    status_code = status.HTTP_502_BAD_GATEWAY
    default_code = "PAYMENT_GATEWAY_ERROR"
    default_detail = (
        "Le service de paiement est momentanément indisponible. Réessayez dans un instant."
    )


def generer_reference(commande_id):
    """Référence unique et non devinable d'une tentative (ex. ALM-42-9f3a1c7e2b)."""
    return f"ALM-{commande_id}-{secrets.token_hex(5)}"


def initier_paiement(*, commande, telephone, operateur):
    """Crée une tentative et demande à la passerelle de débiter l'acheteur.

    La tentative est enregistrée et validée en base AVANT l'appel réseau :
    si l'agrégateur confirme très vite (webhook avant même notre réponse), la
    référence existe déjà et le webhook trouve sa tentative.
    """
    passerelle = passerelle_active()
    with transaction.atomic():
        # Verrou sur le paiement : deux clics simultanés sur « Payer » ne
        # peuvent pas créer deux demandes concurrentes incohérentes.
        paiement = Paiement.objects.select_for_update().get(commande_id=commande.id)
        commande = Commande.objects.get(pk=commande.id)

        if commande.mode_paiement != Commande.ModePaiement.MOBILE_MONEY:
            raise PaiementNonApplicable()
        if paiement.statut == Paiement.Statut.PAYE:
            raise PaiementDejaEffectue()
        if commande.statut != Commande.Statut.ATTENTE_PAIEMENT:
            raise PaiementNonApplicable("Cette commande n'attend plus de paiement.")
        if paiement.expire_at and timezone.now() >= paiement.expire_at:
            raise PaiementExpire()

        tentative = TentativePaiement.objects.create(
            paiement=paiement,
            reference=generer_reference(commande.id),
            passerelle=passerelle.nom,
            operateur=operateur,
            telephone=telephone,
            montant=paiement.montant,
        )
        # Une relance après un échec remet le paiement « en attente ».
        paiement.statut = Paiement.Statut.EN_ATTENTE
        paiement.operateur = operateur
        paiement.passerelle = passerelle.nom
        paiement.save(update_fields=["statut", "operateur", "passerelle"])

    try:
        resultat = passerelle.initier_paiement(tentative)
    except ErreurPasserelle as exc:
        # Le détail technique va dans les logs (et Sentry), jamais à l'acheteur.
        logger.error(
            "Échec de la demande de paiement",
            extra={"reference": tentative.reference, "erreur": str(exc)},
        )
        TentativePaiement.objects.filter(pk=tentative.pk).update(
            statut=TentativePaiement.Statut.ECHOUEE
        )
        raise PasserelleIndisponible() from exc

    if resultat.reference_externe:
        TentativePaiement.objects.filter(pk=tentative.pk).update(
            reference_externe=resultat.reference_externe
        )
    tentative.refresh_from_db()
    return tentative


def appliquer_resultat(resultat):
    """Applique l'état réel d'une tentative et retourne un résumé pour l'audit.

    Idempotent : appelée plusieurs fois avec le même résultat, elle ne modifie
    les données qu'au premier appel.
    """
    with transaction.atomic():
        try:
            tentative = TentativePaiement.objects.select_for_update().get(
                reference=resultat.reference
            )
        except TentativePaiement.DoesNotExist:
            logger.warning("Résultat de paiement pour une référence inconnue")
            return "référence inconnue"
        paiement = Paiement.objects.select_for_update().get(pk=tentative.paiement_id)

        if tentative.statut == TentativePaiement.Statut.PAYEE:
            return "déjà traité"
        if resultat.statut == TentativePaiement.Statut.EN_ATTENTE:
            return "toujours en attente"

        if resultat.statut == TentativePaiement.Statut.PAYEE:
            return _confirmer(tentative, paiement, resultat)

        # Échec ou expiration de cette tentative.
        tentative.statut = resultat.statut
        tentative.save(update_fields=["statut", "updated_at"])
        autre_en_cours = paiement.tentatives.filter(
            statut=TentativePaiement.Statut.EN_ATTENTE
        ).exists()
        if paiement.statut == Paiement.Statut.EN_ATTENTE and not autre_en_cours:
            # L'acheteur voit l'échec et peut relancer tant que l'échéance
            # n'est pas atteinte ; la commande reste « attente_paiement ».
            paiement.statut = Paiement.Statut.ECHOUE
            paiement.save(update_fields=["statut"])
        return f"tentative {resultat.statut}"


def _encaisser(tentative, resultat):
    """Marque la tentative payée et inscrit l'argent reçu au séquestre."""
    tentative.statut = TentativePaiement.Statut.PAYEE
    if resultat.reference_externe:
        tentative.reference_externe = resultat.reference_externe
    tentative.save(update_fields=["statut", "reference_externe", "updated_at"])
    return sequestre.bloquer(tentative, resultat.montant)


def _confirmer(tentative, paiement, resultat):
    """Valide un paiement réussi après contrôle strict du montant et de la devise."""
    if (resultat.devise or "").upper() != "XAF" or not resultat.montant:
        # Devise inconnue : impossible d'inscrire ce montant dans un registre
        # en FCFA. On ne confirme rien ; un humain doit traiter (Sentry).
        logger.error(
            "Paiement refusé : devise incohérente",
            extra={"reference": tentative.reference, "devise_recue": resultat.devise},
        )
        return "refusé : devise incohérente"

    if resultat.montant != tentative.montant:
        # L'argent est bien arrivé, mais pas le bon montant : on ne confirme
        # pas la commande et on rend à l'acheteur exactement ce qu'il a payé.
        logger.error(
            "Paiement refusé : montant incohérent, remboursement automatique",
            extra={
                "reference": tentative.reference,
                "montant_attendu": tentative.montant,
                "montant_recu": resultat.montant,
            },
        )
        blocage = _encaisser(tentative, resultat)
        sequestre.rembourser_encaissement(blocage, "Montant reçu différent du montant dû.")
        return "refusé : montant incohérent, remboursement lancé"

    blocage = _encaisser(tentative, resultat)

    if paiement.statut == Paiement.Statut.PAYE:
        # Deux tentatives ont abouti : l'acheteur a payé deux fois. Le second
        # encaissement lui est rendu automatiquement.
        logger.error(
            "Double encaissement détecté : remboursement automatique",
            extra={"reference": tentative.reference, "commande_id": paiement.commande_id},
        )
        sequestre.rembourser_encaissement(blocage, "Paiement reçu en double.")
        return "double encaissement : remboursement lancé"

    paiement.statut = Paiement.Statut.PAYE
    paiement.paye_at = timezone.now()
    paiement.reference_transaction = tentative.reference
    paiement.operateur = tentative.operateur
    paiement.passerelle = tentative.passerelle
    paiement.save(
        update_fields=["statut", "paye_at", "reference_transaction", "operateur", "passerelle"]
    )

    # Verrou sur la commande : l'échéance (annulation) et ce paiement ne
    # peuvent pas se croiser sans que l'un voie le résultat de l'autre.
    commande = Commande.objects.select_for_update().get(pk=paiement.commande_id)
    if commande.statut != Commande.Statut.ATTENTE_PAIEMENT:
        # Le paiement arrive après l'annulation (échéance dépassée, par ex.).
        # L'argent est encaissé mais la commande n'existe plus : on le rend.
        logger.error(
            "Paiement reçu sur une commande qui n'attend plus de paiement",
            extra={"reference": tentative.reference, "statut_commande": commande.statut},
        )
        sequestre.rembourser_encaissement(blocage, "Paiement reçu après l'annulation.")
        return "payé après annulation : remboursement lancé"

    # La commande passe au vendeur ; transitionner notifie acheteur et vendeur.
    transitionner(
        commande, Commande.Statut.ATTENTE_VENDEUR, None, "Paiement Mobile Money confirmé."
    )
    return "paiement confirmé"


def actualiser_depuis_passerelle(tentative):
    """Relit l'état d'une tentative en attente, au plus une fois par période.

    Filet de sécurité si un webhook s'est perdu : le suivi du frontend finit
    toujours par voir le bon statut. Les erreurs réseau sont ignorées ici (on
    réessaiera au prochain passage).
    """
    if tentative.statut != TentativePaiement.Statut.EN_ATTENTE:
        return
    cle = f"paiement-relecture:{tentative.reference}"
    if not cache.add(cle, "1", PERIODE_RELECTURE_SECONDES):
        return
    passerelle = obtenir_passerelle(tentative.passerelle)
    if passerelle is None:
        return
    try:
        appliquer_resultat(passerelle.verifier_statut(tentative.reference))
    except ErreurPasserelle:
        logger.warning(
            "Relecture du paiement impossible", extra={"reference": tentative.reference}
        )


def traiter_webhook(passerelle, corps, entetes):
    """Authentifie, journalise et applique un webhook. Retourne False si refusé.

    Le webhook ne sert que de signal : l'état réel est relu auprès de la
    passerelle avant toute écriture. Un attaquant qui rejouerait un vieux
    webhook valide ne peut donc rien confirmer qui ne soit vraiment payé.
    """
    texte = corps[:TAILLE_MAX_PAYLOAD].decode("utf-8", errors="replace")
    try:
        evenement_recu = passerelle.lire_evenement(corps)
    except ValueError:
        evenement_recu = None

    if not passerelle.verifier_signature(corps, entetes):
        EvenementPaiement.objects.create(
            fournisseur=passerelle.nom,
            reference=getattr(evenement_recu, "reference", None),
            evenement=getattr(evenement_recu, "evenement", None) or "inconnu",
            payload=texte,
            signature_valide=False,
            resultat="signature invalide",
        )
        logger.warning(
            "Webhook de paiement à la signature invalide",
            extra={"fournisseur": passerelle.nom},
        )
        return False

    if evenement_recu is None or not evenement_recu.reference:
        EvenementPaiement.objects.create(
            fournisseur=passerelle.nom,
            reference=None,
            evenement=getattr(evenement_recu, "evenement", None) or "illisible",
            payload=texte,
            signature_valide=True,
            traite_at=timezone.now(),
            resultat="ignoré : référence absente",
        )
        return True

    evenement = _enregistrer_evenement(passerelle.nom, evenement_recu, texte)
    if evenement.traite_at is not None:
        # Livraison répétée d'un webhook déjà appliqué : rien à refaire.
        return True

    if evenement_recu.evenement.startswith(("transfer.", "refund.")):
        # Reversement vendeur ou remboursement acheteur (séquestre, B2).
        resume = sequestre.appliquer_evenement_operation(evenement_recu)
        EvenementPaiement.objects.filter(pk=evenement.pk).update(
            traite_at=timezone.now(), resultat=resume[:200]
        )
        return True

    try:
        resume = appliquer_resultat(passerelle.verifier_statut(evenement_recu.reference))
    except ErreurPasserelle:
        # On garde l'événement non traité : la prochaine livraison du même
        # webhook (ou la relecture du suivi) relancera la vérification.
        EvenementPaiement.objects.filter(pk=evenement.pk).update(
            resultat="vérification auprès de la passerelle impossible"
        )
        return True

    EvenementPaiement.objects.filter(pk=evenement.pk).update(
        traite_at=timezone.now(), resultat=resume[:200]
    )
    return True


def _enregistrer_evenement(fournisseur, evenement_recu, texte):
    """Crée l'événement, ou retrouve celui déjà reçu (contrainte d'unicité)."""
    cle = {
        "fournisseur": fournisseur,
        "reference": evenement_recu.reference,
        "evenement": evenement_recu.evenement,
        "signature_valide": True,
    }
    try:
        with transaction.atomic():
            return EvenementPaiement.objects.create(payload=texte, **cle)
    except IntegrityError:
        # Deux livraisons simultanées : la seconde réutilise la première.
        return EvenementPaiement.objects.get(**cle)
