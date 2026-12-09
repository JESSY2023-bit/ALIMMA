"""Modèles des tentatives de paiement Mobile Money et des webhooks reçus.

Le paiement d'une commande (``commandes.Paiement``) reste unique. Chaque fois
que l'acheteur lance ou relance le paiement sur son téléphone, une
``TentativePaiement`` est créée avec sa propre référence. Ainsi, même si une
ancienne tentative est confirmée en retard par l'opérateur, on sait toujours à
quelle commande l'argent appartient.
"""
from django.db import models
from django.db.models.functions import Now
from django.utils import timezone


class TentativePaiement(models.Model):
    """Une demande de paiement envoyée à la passerelle pour une commande."""

    class Statut(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente de validation par l'acheteur"
        PAYEE = "payee", "Payée"
        ECHOUEE = "echouee", "Échouée"
        EXPIREE = "expiree", "Expirée"

    paiement = models.ForeignKey(
        "commandes.Paiement", on_delete=models.CASCADE, related_name="tentatives"
    )
    # Référence générée par ALIMMA et transmise à la passerelle. C'est elle
    # que la passerelle renvoie dans ses webhooks : elle doit être unique.
    reference = models.CharField(max_length=64, unique=True)
    # Identifiant interne attribué par la passerelle (ex. « trx_… »), conservé
    # pour les échanges avec son support en cas de litige.
    reference_externe = models.CharField(max_length=100, null=True, blank=True)
    passerelle = models.CharField(max_length=30)
    operateur = models.CharField(max_length=10)
    # Numéro débité. Il peut différer du numéro du compte ALIMMA (paiement
    # par un proche) : on le garde pour l'audit et le service client.
    telephone = models.CharField(max_length=20)
    montant = models.PositiveBigIntegerField()
    statut = models.CharField(
        max_length=20, choices=Statut.choices, default=Statut.EN_ATTENTE
    )
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())
    updated_at = models.DateTimeField(auto_now=True, db_default=Now())

    class Meta:
        db_table = "tentatives_paiement"
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(fields=["paiement", "created_at"], name="idx_tentatives_paiement"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    statut__in=["en_attente", "payee", "echouee", "expiree"]
                ),
                name="tentatives_statut_valide",
            ),
        ]


class EvenementPaiement(models.Model):
    """Journal d'audit de chaque webhook reçu d'une passerelle.

    On enregistre le corps brut tel qu'il est arrivé, avant tout traitement :
    en cas de contestation avec l'agrégateur, c'est la preuve de ce qui a été
    reçu. Les webhooks à la signature invalide sont aussi gardés (tentative de
    fraude à analyser), mais ne sont jamais traités.
    """

    fournisseur = models.CharField(max_length=30)
    # Référence ALIMMA de la tentative concernée (vide si le corps est illisible).
    reference = models.CharField(max_length=64, null=True, blank=True)
    evenement = models.CharField(max_length=60)
    payload = models.TextField()
    signature_valide = models.BooleanField()
    # Rempli une fois l'événement appliqué. Tant qu'il est vide, une nouvelle
    # livraison du même webhook relance le traitement (reprise après panne).
    traite_at = models.DateTimeField(null=True, blank=True)
    resultat = models.CharField(max_length=200, null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "evenements_paiement"
        ordering = ("-created_at", "-id")
        constraints = [
            # Idempotence : un même événement signé n'est enregistré qu'une
            # fois, même si la passerelle le renvoie plusieurs fois.
            models.UniqueConstraint(
                fields=["fournisseur", "reference", "evenement"],
                condition=models.Q(signature_valide=True),
                name="evenements_paiement_uniques",
            ),
        ]
