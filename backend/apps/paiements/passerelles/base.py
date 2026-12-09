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

    ``incertaine`` vaut True quand on ne sait pas si la passerelle a exécuté
    la demande (coupure réseau, délai dépassé, erreur 5xx). Pour un envoi
    d'argent, on ne réessaie alors JAMAIS automatiquement : un humain vérifie
    d'abord chez la passerelle, sinon le vendeur pourrait être payé deux fois.
    """

    def __init__(self, message, *, incertaine=False):
        super().__init__(message)
        self.incertaine = incertaine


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
    """Contenu utile d'un webhook : quelle opération, quel type d'événement.

    ``reference`` est notre référence quand la passerelle la renvoie ;
    ``identifiant`` est l'identifiant de la passerelle (ex. « trf_… »), utile
    pour les reversements et remboursements.
    """

    reference: str | None
    evenement: str
    identifiant: str | None = None


@dataclass(frozen=True)
class ResultatOperation:
    """État d'une opération sortante (reversement ou remboursement).

    ``statut`` vaut toujours une valeur de ``MouvementSequestre.Statut`` :
    « en_attente », « effectue » ou « echoue ».
    """

    statut: str
    reference_externe: str | None = None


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

    def initier_reversement(self, mouvement):
        """Verse ``mouvement.montant`` au vendeur (``mouvement.telephone``).

        Retourne un ``ResultatOperation``. ``mouvement.reference`` doit être
        transmise à la passerelle pour qu'un second envoi soit refusé chez elle.
        """
        raise NotImplementedError

    def verifier_reversement(self, reference_externe):
        """Retourne l'état réel d'un reversement (``ResultatOperation``)."""
        raise NotImplementedError

    def rembourser(self, mouvement):
        """Rend ``mouvement.montant`` à l'acheteur pour le paiement d'origine.

        Le paiement d'origine est ``mouvement.tentative_paiement`` (sa
        référence identifie l'encaissement chez la passerelle).
        """
        raise NotImplementedError

    def verifier_remboursement(self, reference_externe):
        """Retourne l'état réel d'un remboursement (``ResultatOperation``)."""
        raise NotImplementedError
