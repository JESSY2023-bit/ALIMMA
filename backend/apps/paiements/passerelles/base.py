"""Contrat commun à toutes les passerelles de paiement.

Le reste du code ne parle qu'à cette interface : il ne sait pas si l'argent
passe par Notch Pay, un autre agrégateur ou la passerelle simulée. Changer
d'agrégateur revient donc à écrire une nouvelle classe, sans toucher aux
commandes ni aux vues.
"""
from dataclasses import dataclass


class ErreurPasserelle(Exception):
    """La passerelle est injoignable ou a refusé la demande.

    Le message est destiné aux logs techniques : il ne doit jamais contenir de
    clé d'API. Les vues le traduisent en message neutre pour l'utilisateur.
    """


@dataclass(frozen=True)
class ResultatPaiement:
    """État d'un paiement tel que la passerelle le décrit, déjà normalisé.

    ``statut`` vaut toujours une valeur de ``TentativePaiement.Statut`` :
    chaque passerelle traduit son propre vocabulaire vers celui d'ALIMMA.
    """

    reference: str
    statut: str
    montant: int | None = None
    devise: str | None = None
    reference_externe: str | None = None


@dataclass(frozen=True)
class EvenementRecu:
    """Contenu utile d'un webhook : quelle tentative, quel type d'événement."""

    reference: str | None
    evenement: str


class PasserellePaiement:
    """Interface que chaque passerelle doit implémenter."""

    nom = "abstraite"

    def initier_paiement(self, tentative):
        """Envoie la demande de paiement au téléphone de l'acheteur.

        Retourne un ``ResultatPaiement`` (en général « en_attente » : l'acheteur
        doit encore valider l'invite USSD sur son téléphone). Lève
        ``ErreurPasserelle`` si la demande n'a pas pu être transmise.
        """
        raise NotImplementedError

    def verifier_statut(self, reference):
        """Interroge la passerelle pour connaître l'état réel d'une tentative.

        C'est la source de vérité : un webhook ne fait que signaler qu'il faut
        vérifier, il ne suffit jamais à lui seul à valider un paiement.
        """
        raise NotImplementedError

    def verifier_signature(self, corps, entetes):
        """Retourne True si le webhook a bien été signé par la passerelle."""
        raise NotImplementedError

    def lire_evenement(self, corps):
        """Extrait la référence et le type d'événement d'un corps de webhook.

        Lève ``ValueError`` si le corps n'est pas exploitable.
        """
        raise NotImplementedError

    def initier_reversement(self, *args, **kwargs):
        """Reverse l'argent au vendeur : sera implémenté avec le séquestre (B2)."""
        raise NotImplementedError("Les reversements vendeur arrivent avec la tâche B2.")

    def rembourser(self, *args, **kwargs):
        """Rembourse l'acheteur : sera implémenté avec le séquestre (B2)."""
        raise NotImplementedError("Les remboursements arrivent avec la tâche B2.")
