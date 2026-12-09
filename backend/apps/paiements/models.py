"""Modèles du paiement Mobile Money, du séquestre et des webhooks reçus.

Le paiement d'une commande (``commandes.Paiement``) reste unique. Chaque fois
que l'acheteur lance ou relance le paiement sur son téléphone, une
``TentativePaiement`` est créée avec sa propre référence. Ainsi, même si une
ancienne tentative est confirmée en retard par l'opérateur, on sait toujours à
quelle commande l'argent appartient.

Le séquestre (``MouvementSequestre``) est le livre de comptes de l'argent
confié à ALIMMA : bloqué au paiement, libéré quand la commande est terminée,
puis reversé au vendeur (moins la commission) ou rendu à l'acheteur. Ce
registre est en ajout seul, protégé à la fois dans ``save()`` et par un
trigger PostgreSQL (migration 0002) qui bloque aussi le SQL direct.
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


class MouvementNonModifiable(Exception):
    """Levée quand on tente de réécrire ou supprimer une ligne du séquestre."""


class MouvementSequestre(models.Model):
    """Une ligne du registre de l'argent confié à ALIMMA pour une commande.

    Le registre fonctionne comme un livre de comptes : on AJOUTE des lignes,
    on ne les modifie ni ne les supprime. Seul le suivi d'une opération
    sortante encore « en attente » (remboursement, reversement) peut évoluer
    vers « effectué » ou « échoué ». Une ligne terminée est figée.

    Signification des types (montants toujours positifs, en FCFA) :
    - blocage       : argent reçu de l'acheteur et gardé par ALIMMA ;
    - remboursement : argent rendu à l'acheteur (sort du blocage) ;
    - liberation    : la commande est terminée, l'argent bloqué devient dû ;
    - commission    : part gardée par ALIMMA sur l'argent libéré ;
    - reversement   : part versée au vendeur sur son compte Mobile Money.

    Invariant vérifié par ``verifier_sequestre`` : pour une commande close,
    encaissé = remboursé + commission + reversé.
    """

    class Type(models.TextChoices):
        BLOCAGE = "blocage", "Blocage"
        LIBERATION = "liberation", "Libération"
        COMMISSION = "commission", "Commission ALIMMA"
        REMBOURSEMENT = "remboursement", "Remboursement acheteur"
        REVERSEMENT = "reversement", "Reversement vendeur"

    class Statut(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente"
        EFFECTUE = "effectue", "Effectué"
        ECHOUE = "echoue", "Échoué"

    # Champs qu'on a le droit de faire évoluer sur une opération en attente.
    CHAMPS_SUIVI = {"statut", "reference_externe", "tentatives", "erreur", "traite_at"}

    commande = models.ForeignKey(
        "commandes.Commande", on_delete=models.PROTECT, related_name="mouvements_sequestre"
    )
    type = models.CharField(max_length=20, choices=Type.choices)
    montant = models.PositiveBigIntegerField()
    statut = models.CharField(max_length=20, choices=Statut.choices)
    # Référence ALIMMA de l'opération, transmise à la passerelle pour qu'une
    # même opération ne puisse pas être exécutée deux fois chez elle.
    reference = models.CharField(max_length=64, unique=True)
    reference_externe = models.CharField(max_length=100, null=True, blank=True)
    # Passerelle qui exécute l'opération : un remboursement passe toujours par
    # celle qui a encaissé l'argent. Vide pour les écritures internes.
    passerelle = models.CharField(max_length=30, null=True, blank=True)
    # Paiement d'origine : sert à rattacher blocage et remboursement à
    # l'encaissement précis (une commande peut en avoir deux si l'acheteur a
    # payé deux fois par erreur).
    tentative_paiement = models.ForeignKey(
        TentativePaiement,
        on_delete=models.PROTECT,
        related_name="mouvements_sequestre",
        null=True,
        blank=True,
    )
    # Coordonnées du bénéficiaire figées au moment de l'opération : si le
    # vendeur change de compte ensuite, on sait toujours où l'argent est parti.
    operateur = models.CharField(max_length=10, null=True, blank=True)
    telephone = models.CharField(max_length=20, null=True, blank=True)
    nom_beneficiaire = models.CharField(max_length=120, null=True, blank=True)
    motif = models.CharField(max_length=200, null=True, blank=True)
    # Nombre d'envois à la passerelle (0 ou 1). On n'envoie jamais deux fois
    # la même ligne : une nouvelle tentative est une nouvelle ligne.
    tentatives = models.PositiveIntegerField(default=0)
    erreur = models.CharField(max_length=300, null=True, blank=True)
    traite_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())

    class Meta:
        db_table = "mouvements_sequestre"
        ordering = ("created_at", "id")
        indexes = [
            models.Index(fields=["commande", "type"], name="idx_sequestre_commande"),
            models.Index(fields=["type", "statut"], name="idx_sequestre_type_statut"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(montant__gt=0), name="sequestre_montant_positif"
            ),
            # Un encaissement n'est bloqué qu'une fois, même si le webhook est rejoué.
            models.UniqueConstraint(
                fields=["tentative_paiement"],
                condition=models.Q(type="blocage"),
                name="sequestre_blocage_unique",
            ),
            # Un encaissement n'est remboursé qu'une fois (hors tentatives échouées).
            models.UniqueConstraint(
                fields=["tentative_paiement"],
                condition=models.Q(type="remboursement") & ~models.Q(statut="echoue"),
                name="sequestre_remboursement_unique",
            ),
            # Une commande n'est libérée qu'une fois, et commissionnée qu'une fois.
            models.UniqueConstraint(
                fields=["commande"],
                condition=models.Q(type="liberation"),
                name="sequestre_liberation_unique",
            ),
            models.UniqueConstraint(
                fields=["commande"],
                condition=models.Q(type="commission"),
                name="sequestre_commission_unique",
            ),
            # Jamais deux reversements actifs pour une même commande : c'est la
            # garantie en base qu'un vendeur ne peut pas être payé deux fois.
            models.UniqueConstraint(
                fields=["commande"],
                condition=models.Q(type="reversement") & ~models.Q(statut="echoue"),
                name="sequestre_reversement_unique",
            ),
        ]

    def save(self, *args, **kwargs):
        """Interdit toute réécriture, sauf le suivi d'une opération en attente."""
        if self.pk is not None:
            update_fields = set(kwargs.get("update_fields") or ())
            ancien = MouvementSequestre.objects.filter(pk=self.pk).values_list(
                "statut", flat=True
            ).first()
            if (
                not update_fields
                or not update_fields <= self.CHAMPS_SUIVI
                or ancien != self.Statut.EN_ATTENTE
            ):
                raise MouvementNonModifiable(
                    "Le registre du séquestre est en ajout seul : créez une nouvelle ligne."
                )
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        """Une ligne du séquestre ne se supprime jamais."""
        raise MouvementNonModifiable("Le registre du séquestre est en ajout seul.")


class CompteReversement(models.Model):
    """Compte Mobile Money sur lequel le vendeur reçoit ses ventes.

    Toute création ou modification exige un code OTP envoyé au téléphone du
    compte ALIMMA : une session volée ne suffit pas à détourner les gains.
    """

    utilisateur = models.OneToOneField(
        "accounts.Utilisateur", on_delete=models.CASCADE, related_name="compte_reversement"
    )
    operateur = models.CharField(max_length=10)
    numero = models.CharField(max_length=20)
    nom_titulaire = models.CharField(max_length=120)
    created_at = models.DateTimeField(default=timezone.now, db_default=Now())
    updated_at = models.DateTimeField(auto_now=True, db_default=Now())

    class Meta:
        db_table = "comptes_reversement"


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
