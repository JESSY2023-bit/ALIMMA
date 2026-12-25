"""Séquestre : l'argent de l'acheteur est gardé par ALIMMA jusqu'à la réception.

Cycle de l'argent d'une commande payée par Mobile Money :

1. paiement confirmé            → ligne « blocage » (argent gardé par ALIMMA) ;
2. commande terminée            → « liberation » du solde bloqué, puis
                                  « commission » (part ALIMMA) et
                                  « reversement » du reste au vendeur ;
3. commande annulée/remboursée  → « remboursement » à l'acheteur.

Un litige ouvert bloque tout : l'argent n'est libéré qu'au passage
« terminee », que seul un modérateur peut décider depuis un litige.

Garanties :
- le registre est en ajout seul (voir ``MouvementSequestre``) ;
- une ligne n'est envoyée à la passerelle qu'UNE fois (compteur
  ``tentatives`` posé sous verrou avant l'appel réseau) ; réessayer, c'est
  créer une nouvelle ligne, et la base interdit deux reversements actifs
  pour une même commande ;
- en cas d'issue incertaine (coupure réseau pendant un envoi d'argent), on
  ne renvoie jamais automatiquement : un administrateur est alerté et
  clôture la ligne après vérification chez la passerelle ;
- après ``SEQUESTRE_MAX_ECHECS`` échecs, les essais s'arrêtent et les
  administrateurs sont alertés.

L'invariant « encaissé = remboursé + commission + reversé » est contrôlé
par la commande ``python manage.py verifier_sequestre``.
"""
import logging
import secrets
from datetime import timedelta

import django_rq
from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.db.models import Exists, OuterRef, Q, Sum
from django.utils import timezone

from apps.accounts.models import Utilisateur
from apps.commandes.models import Commande, Paiement
from apps.notifications.services import notifier

from .models import CompteReversement, MouvementSequestre
from .passerelles import ErreurPasserelle, obtenir_passerelle, passerelle_active

logger = logging.getLogger(__name__)

Type = MouvementSequestre.Type
Statut = MouvementSequestre.Statut
# Une opération « active » compte dans les soldes : en cours ou réussie.
STATUTS_ACTIFS = (Statut.EN_ATTENTE, Statut.EFFECTUE)
# Délai après lequel une ligne jamais envoyée (tâche RQ perdue) est renvoyée.
DELAI_RELANCE_ENVOI = timedelta(minutes=5)
MESSAGE_INCERTAIN = (
    "Issue incertaine : vérifier chez la passerelle puis clôturer avec "
    "« manage.py cloturer_mouvement »."
)


# --- Lecture des soldes -------------------------------------------------------


def _somme(commande_id, type_, statuts=None):
    """Somme des montants d'un type de ligne pour une commande."""
    lignes = MouvementSequestre.objects.filter(commande_id=commande_id, type=type_)
    if statuts is not None:
        lignes = lignes.filter(statut__in=statuts)
    return lignes.aggregate(total=Sum("montant"))["total"] or 0


def soldes(commande_id):
    """Résumé de l'argent d'une commande, en FCFA.

    - ``bloque_restant`` : argent encore gardé, ni rendu ni libéré ;
    - ``a_reverser``     : argent libéré qui n'a pas encore de reversement actif.
    """
    bloque = _somme(commande_id, Type.BLOCAGE)
    rembourse = _somme(commande_id, Type.REMBOURSEMENT, STATUTS_ACTIFS)
    libere = _somme(commande_id, Type.LIBERATION)
    commission = _somme(commande_id, Type.COMMISSION)
    reverse = _somme(commande_id, Type.REVERSEMENT, STATUTS_ACTIFS)
    return {
        "bloque": bloque,
        "rembourse": rembourse,
        "libere": libere,
        "commission": commission,
        "reverse": reverse,
        "bloque_restant": bloque - rembourse - libere,
        "a_reverser": libere - commission - reverse,
    }


def _reference(prefixe, commande_id):
    """Référence unique et non devinable d'une ligne (ex. REV-42-9f3a1c7e2b)."""
    return f"{prefixe}-{commande_id}-{secrets.token_hex(5)}"


def _mettre_en_file(mouvement_id):
    """Envoie la ligne à la passerelle dans le worker, après validation en base."""
    transaction.on_commit(
        lambda: django_rq.get_queue("default", is_async=settings.RQ_ASYNC).enqueue(
            executer_mouvement, mouvement_id
        )
    )


# --- Création des lignes ------------------------------------------------------


def bloquer(tentative, montant):
    """Inscrit l'argent reçu d'un encaissement. Idempotent par encaissement.

    Appelée sous le verrou de la tentative (``paiements.services``) : deux
    webhooks simultanés ne peuvent pas bloquer deux fois le même argent.
    """
    existant = MouvementSequestre.objects.filter(
        tentative_paiement=tentative, type=Type.BLOCAGE
    ).first()
    if existant:
        return existant
    return MouvementSequestre.objects.create(
        commande_id=tentative.paiement.commande_id,
        type=Type.BLOCAGE,
        montant=montant,
        statut=Statut.EFFECTUE,
        reference=_reference("BLQ", tentative.paiement.commande_id),
        reference_externe=tentative.reference_externe,
        passerelle=tentative.passerelle,
        tentative_paiement=tentative,
        operateur=tentative.operateur,
        telephone=tentative.telephone,
        traite_at=timezone.now(),
    )


def rembourser_encaissement(blocage, motif, montant=None):
    """Crée le remboursement d'un encaissement (intégral par défaut), s'il est dû.

    ``montant`` permet un remboursement partiel (décision de litige). Un
    encaissement n'a jamais qu'un seul remboursement actif à la fois.

    Retourne la ligne créée, ou None si rien n'est à faire (déjà remboursé,
    remboursement en cours, argent déjà libéré, trop d'échecs).
    """
    montant = blocage.montant if montant is None else montant
    tentative = blocage.tentative_paiement
    lignes = MouvementSequestre.objects.filter(
        tentative_paiement=tentative, type=Type.REMBOURSEMENT
    )
    if lignes.filter(statut__in=STATUTS_ACTIFS).exists():
        return None
    if lignes.filter(statut=Statut.ECHOUE).count() >= settings.SEQUESTRE_MAX_ECHECS:
        return None
    if montant <= 0 or montant > blocage.montant:
        raise ValueError("Montant de remboursement invalide.")
    if soldes(blocage.commande_id)["bloque_restant"] < montant:
        # L'argent a déjà été libéré pour le vendeur : on ne peut pas le
        # rendre une seconde fois. Cas anormal, à examiner par un humain.
        logger.error(
            "Remboursement impossible : argent déjà libéré",
            extra={"commande_id": blocage.commande_id, "blocage": blocage.reference},
        )
        return None
    mouvement = MouvementSequestre.objects.create(
        commande_id=blocage.commande_id,
        type=Type.REMBOURSEMENT,
        montant=montant,
        statut=Statut.EN_ATTENTE,
        reference=_reference("RMB", blocage.commande_id),
        passerelle=blocage.passerelle,
        tentative_paiement=tentative,
        operateur=tentative.operateur,
        telephone=tentative.telephone,
        motif=motif[:200],
    )
    _mettre_en_file(mouvement.id)
    return mouvement


def rembourser_commande(commande, motif):
    """Rend à l'acheteur tout l'argent encore bloqué d'une commande."""
    blocages = MouvementSequestre.objects.filter(
        commande_id=commande.id, type=Type.BLOCAGE
    ).select_related("tentative_paiement")
    return [m for m in (rembourser_encaissement(b, motif) for b in blocages) if m]


def rembourser_partiellement(commande, montant, motif):
    """Rend une partie de l'argent bloqué (décision partielle d'un litige).

    Le remboursement porte sur l'encaissement principal de la commande. Le
    reste sera libéré pour le vendeur quand la commande passera « terminee ».
    """
    restant = soldes(commande.id)["bloque_restant"]
    if montant <= 0 or montant >= restant:
        raise ValueError("Le remboursement partiel doit être inférieur au montant payé.")
    blocage = (
        MouvementSequestre.objects.filter(commande_id=commande.id, type=Type.BLOCAGE)
        .select_related("tentative_paiement")
        .order_by("-montant", "id")
        .first()
    )
    return rembourser_encaissement(blocage, motif, montant)


def liberer(commande):
    """Libère l'argent d'une commande terminée et prépare le reversement.

    Le vendeur reçoit le solde bloqué moins la commission figée sur la
    commande à sa création. Idempotent : un second appel ne libère rien.
    """
    if commande.statut != Commande.Statut.TERMINEE:
        raise ValueError("Seule une commande terminée peut être libérée.")
    restant = soldes(commande.id)["bloque_restant"]
    if restant <= 0 or MouvementSequestre.objects.filter(
        commande_id=commande.id, type=Type.LIBERATION
    ).exists():
        return None
    maintenant = timezone.now()
    MouvementSequestre.objects.create(
        commande_id=commande.id,
        type=Type.LIBERATION,
        montant=restant,
        statut=Statut.EFFECTUE,
        reference=_reference("LIB", commande.id),
        traite_at=maintenant,
    )
    commission = min(commande.commission_alimma, restant)
    if commission > 0:
        MouvementSequestre.objects.create(
            commande_id=commande.id,
            type=Type.COMMISSION,
            montant=commission,
            statut=Statut.EFFECTUE,
            reference=_reference("COM", commande.id),
            traite_at=maintenant,
        )
    return programmer_reversement(commande)


def programmer_reversement(commande):
    """Crée la ligne de reversement au vendeur si tout est prêt.

    Conditions : commande terminée, argent libéré non encore reversé, aucun
    reversement déjà en cours, compte de reversement configuré depuis assez
    longtemps, et pas trop d'échecs. Sinon, la tâche périodique réessaiera.
    """
    with transaction.atomic():
        # Verrou sur la commande : deux exécutions simultanées de la tâche
        # périodique ne peuvent pas créer deux reversements.
        commande = Commande.objects.select_for_update().get(pk=commande.pk)
        if commande.statut != Commande.Statut.TERMINEE:
            return None
        montant = soldes(commande.id)["a_reverser"]
        if montant <= 0:
            return None
        echecs = MouvementSequestre.objects.filter(
            commande_id=commande.id, type=Type.REVERSEMENT, statut=Statut.ECHOUE
        ).count()
        if echecs >= settings.SEQUESTRE_MAX_ECHECS:
            return None

        compte = CompteReversement.objects.filter(utilisateur_id=commande.vendeur_id).first()
        if compte is None:
            # Un seul SMS par jour pour inviter le vendeur à configurer son compte.
            if cache.add(f"sequestre:compte-requis:{commande.vendeur_id}", "1", 24 * 3600):
                notifier(
                    commande.vendeur,
                    "compte_reversement_requis",
                    {"montant": montant},
                    canaux=("sms",),
                )
            return None
        attente = timedelta(hours=settings.REVERSEMENT_DELAI_CHANGEMENT_COMPTE_HEURES)
        if compte.updated_at > timezone.now() - attente:
            # Compte modifié récemment : on laisse au vendeur le temps de
            # réagir à l'alerte SMS si ce n'était pas lui.
            return None

        mouvement = MouvementSequestre.objects.create(
            commande_id=commande.id,
            type=Type.REVERSEMENT,
            montant=montant,
            statut=Statut.EN_ATTENTE,
            reference=_reference("REV", commande.id),
            passerelle=passerelle_active().nom,
            operateur=compte.operateur,
            telephone=compte.numero,
            nom_beneficiaire=compte.nom_titulaire,
            motif=f"Vente ALIMMA n°{commande.id}",
        )
        _mettre_en_file(mouvement.id)
        return mouvement


def reagir_transition(commande, cible):
    """Effets d'un changement de statut de commande sur le séquestre.

    Appelée par ``commandes.etats.transitionner`` dans la même transaction :
    statut de commande et registre restent toujours cohérents.
    """
    if cible == Commande.Statut.TERMINEE:
        liberer(commande)
    elif cible in (Commande.Statut.ANNULEE, Commande.Statut.REMBOURSEE):
        rembourser_commande(commande, f"Commande n°{commande.id} {cible}.")


# --- Exécution par la passerelle ----------------------------------------------


def _passerelle_de(mouvement):
    """Passerelle chargée d'exécuter une ligne (None si non disponible)."""
    return obtenir_passerelle(mouvement.passerelle)


def executer_mouvement(mouvement_id):
    """Tâche RQ : envoie UNE fois une ligne en attente à la passerelle."""
    with transaction.atomic():
        # « of=self » : on verrouille la ligne du registre seule ; PostgreSQL
        # refuse de verrouiller une jointure facultative (tentative absente).
        mouvement = (
            MouvementSequestre.objects.select_for_update(of=("self",))
            .select_related("tentative_paiement")
            .get(pk=mouvement_id)
        )
        if mouvement.statut != Statut.EN_ATTENTE or mouvement.tentatives > 0:
            # Déjà envoyée (relance RQ, double mise en file) : on ne renvoie pas.
            return
        # Le compteur est validé en base AVANT l'appel réseau : même si le
        # worker s'arrête pendant l'appel, la ligne ne sera jamais renvoyée.
        mouvement.tentatives = 1
        mouvement.save(update_fields=["tentatives"])

    passerelle = _passerelle_de(mouvement)
    try:
        if passerelle is None:
            raise ErreurPasserelle(f"Passerelle « {mouvement.passerelle} » indisponible.")
        if mouvement.type == Type.REVERSEMENT:
            resultat = passerelle.initier_reversement(mouvement)
        else:
            resultat = passerelle.rembourser(mouvement)
    except ErreurPasserelle as exc:
        if exc.incertaine:
            _noter_incertitude(mouvement, str(exc))
        else:
            _terminer(mouvement, Statut.ECHOUE, erreur=str(exc))
        return
    _appliquer(mouvement, resultat.statut, resultat.reference_externe)


def actualiser_mouvement(mouvement):
    """Relit chez la passerelle l'état d'une ligne envoyée et en attente."""
    if mouvement.statut != Statut.EN_ATTENTE or not mouvement.reference_externe:
        return
    passerelle = _passerelle_de(mouvement)
    if passerelle is None:
        return
    try:
        if mouvement.type == Type.REVERSEMENT:
            resultat = passerelle.verifier_reversement(mouvement.reference_externe)
        else:
            resultat = passerelle.verifier_remboursement(mouvement.reference_externe)
    except ErreurPasserelle:
        logger.warning("Relecture d'une opération impossible", extra={"ref": mouvement.reference})
        return
    _appliquer(mouvement, resultat.statut, resultat.reference_externe)


def _appliquer(mouvement, statut, reference_externe=None):
    """Enregistre l'état renvoyé par la passerelle (idempotent)."""
    if statut in (Statut.EFFECTUE, Statut.ECHOUE):
        _terminer(mouvement, statut, reference_externe=reference_externe)
        return
    with transaction.atomic():
        mouvement = MouvementSequestre.objects.select_for_update().get(pk=mouvement.pk)
        if mouvement.statut == Statut.EN_ATTENTE and reference_externe:
            mouvement.reference_externe = reference_externe
            mouvement.save(update_fields=["reference_externe"])


def _terminer(mouvement, statut, *, reference_externe=None, erreur=None):
    """Passe une ligne en attente à « effectué » ou « échoué », une seule fois."""
    with transaction.atomic():
        mouvement = (
            MouvementSequestre.objects.select_for_update(of=("self",))
            .select_related("commande", "commande__vendeur", "tentative_paiement")
            .get(pk=mouvement.pk)
        )
        if mouvement.statut != Statut.EN_ATTENTE:
            return
        champs = ["statut", "traite_at"]
        mouvement.statut = statut
        mouvement.traite_at = timezone.now()
        if reference_externe:
            mouvement.reference_externe = reference_externe
            champs.append("reference_externe")
        if erreur:
            mouvement.erreur = erreur[:300]
            champs.append("erreur")
        mouvement.save(update_fields=champs)

        if statut == Statut.EFFECTUE:
            _apres_succes(mouvement)
        else:
            _apres_echec(mouvement)


def _apres_succes(mouvement):
    """Prévient le bénéficiaire et met à jour le paiement si tout est rendu."""
    commande = mouvement.commande
    if mouvement.type == Type.REVERSEMENT:
        notifier(
            commande.vendeur,
            "reversement_effectue",
            {"montant": mouvement.montant, "commande_id": commande.id},
            canaux=("sms",),
        )
        return
    notifier(
        commande.acheteur,
        "remboursement_effectue",
        {"montant": mouvement.montant, "commande_id": commande.id},
        canaux=("sms",),
    )
    # Remboursement de l'encaissement principal : le paiement de la commande
    # passe « remboursé ». Un double paiement remboursé ne change rien.
    Paiement.objects.filter(
        commande_id=commande.id,
        statut=Paiement.Statut.PAYE,
        reference_transaction=mouvement.tentative_paiement.reference,
    ).update(statut=Paiement.Statut.REMBOURSE)


def _apres_echec(mouvement):
    """Après un échec certain : nouvel essai au prochain passage, ou alerte."""
    logger.warning(
        "Opération de séquestre échouée",
        extra={"ref": mouvement.reference, "type": mouvement.type},
    )
    filtre = {"type": mouvement.type, "statut": Statut.ECHOUE}
    if mouvement.type == Type.REMBOURSEMENT:
        filtre["tentative_paiement_id"] = mouvement.tentative_paiement_id
    else:
        filtre["commande_id"] = mouvement.commande_id
    if MouvementSequestre.objects.filter(**filtre).count() >= settings.SEQUESTRE_MAX_ECHECS:
        alerter_administrateurs(
            f"{mouvement.get_type_display()} de la commande n°{mouvement.commande_id} "
            f"en échec {settings.SEQUESTRE_MAX_ECHECS} fois : intervention requise.",
            mouvement,
        )


def _noter_incertitude(mouvement, erreur):
    """Garde la ligne « en attente », note le doute et alerte un humain."""
    with transaction.atomic():
        mouvement = MouvementSequestre.objects.select_for_update().get(pk=mouvement.pk)
        if mouvement.statut != Statut.EN_ATTENTE:
            return
        mouvement.erreur = f"{MESSAGE_INCERTAIN} ({erreur})"[:300]
        mouvement.save(update_fields=["erreur"])
    alerter_administrateurs(
        f"Envoi d'argent à l'issue incertaine ({mouvement.reference}) : vérification requise.",
        mouvement,
    )


def cloturer_manuellement(reference, statut, motif):
    """Clôture par un administrateur d'une ligne à l'issue incertaine.

    À utiliser seulement après avoir vérifié l'opération chez la passerelle.
    Un « échoué » relancera un nouvel essai au prochain passage de la tâche.
    """
    if statut not in (Statut.EFFECTUE, Statut.ECHOUE):
        raise ValueError("Statut de clôture invalide.")
    mouvement = MouvementSequestre.objects.get(reference=reference)
    if mouvement.statut != Statut.EN_ATTENTE:
        raise ValueError("Cette ligne est déjà terminée.")
    logger.warning(
        "Clôture manuelle d'une opération de séquestre",
        extra={"ref": reference, "statut": statut, "motif": motif[:200]},
    )
    _terminer(mouvement, statut, erreur=f"Clôture manuelle : {motif}")
    mouvement.refresh_from_db()
    return mouvement


def alerter_administrateurs(message, mouvement=None):
    """Remonte un problème d'argent : log d'erreur (Sentry) + SMS/e-mail admins."""
    logger.error(
        "Alerte séquestre",
        extra={
            "alerte": message,
            "ref": getattr(mouvement, "reference", None),
            "commande_id": getattr(mouvement, "commande_id", None),
        },
    )
    for administrateur in Utilisateur.objects.filter(
        role=Utilisateur.Role.ADMINISTRATEUR, est_actif=True
    ):
        notifier(
            administrateur, "alerte_sequestre", {"message": message}, canaux=("sms", "email")
        )


# --- Webhooks de transferts et remboursements ---------------------------------


def appliquer_evenement_operation(evenement_recu):
    """Retrouve la ligne visée par un webhook et relit son état réel.

    Comme pour les paiements, le webhook n'est qu'un signal : l'état vient
    toujours d'une relecture auprès de la passerelle.
    """
    valeurs = {v for v in (evenement_recu.reference, evenement_recu.identifiant) if v}
    mouvement = (
        MouvementSequestre.objects.filter(
            Q(reference_externe__in=valeurs) | Q(reference__in=valeurs),
            type__in=(Type.REVERSEMENT, Type.REMBOURSEMENT),
        )
        .order_by("-id")
        .first()
    )
    if mouvement is None:
        return "opération inconnue"
    actualiser_mouvement(mouvement)
    mouvement.refresh_from_db()
    return f"{mouvement.get_type_display().lower()} {mouvement.statut}"


# --- Tâche périodique ---------------------------------------------------------


def suivre_sequestre():
    """Fait avancer tout ce qui attend : relectures, envois perdus, nouveaux essais.

    Idempotente : peut tourner autant de fois qu'on veut sans double effet.
    Retourne un petit bilan pour les logs et les tests.
    """
    bilan = {"relus": 0, "renvoyes": 0, "reversements": 0, "remboursements": 0}
    en_attente = MouvementSequestre.objects.filter(
        statut=Statut.EN_ATTENTE, type__in=(Type.REVERSEMENT, Type.REMBOURSEMENT)
    )

    # 1. Opérations envoyées : on relit leur état (webhook perdu).
    for mouvement in en_attente.exclude(reference_externe=None).iterator():
        actualiser_mouvement(mouvement)
        bilan["relus"] += 1

    # 2. Opérations jamais envoyées (tâche RQ perdue) : on les remet en file.
    limite = timezone.now() - DELAI_RELANCE_ENVOI
    for mouvement_id in en_attente.filter(tentatives=0, created_at__lt=limite).values_list(
        "id", flat=True
    ):
        executer_mouvement(mouvement_id)
        bilan["renvoyes"] += 1

    # 3. Commandes terminées dont l'argent libéré attend encore un reversement
    #    (compte configuré entre-temps, délai de sécurité écoulé, échec précédent).
    reversement_actif = MouvementSequestre.objects.filter(
        commande_id=OuterRef("pk"), type=Type.REVERSEMENT, statut__in=STATUTS_ACTIFS
    )
    commandes = (
        Commande.objects.filter(
            statut=Commande.Statut.TERMINEE,
            mouvements_sequestre__type=Type.LIBERATION,
        )
        .exclude(Exists(reversement_actif))
        .distinct()
    )
    for commande in commandes.iterator():
        if programmer_reversement(commande):
            bilan["reversements"] += 1

    # 4. Encaissements dont le remboursement a échoué : nouvel essai.
    remboursement_actif = MouvementSequestre.objects.filter(
        tentative_paiement_id=OuterRef("tentative_paiement_id"),
        type=Type.REMBOURSEMENT,
        statut__in=STATUTS_ACTIFS,
    )
    remboursement_echoue = MouvementSequestre.objects.filter(
        tentative_paiement_id=OuterRef("tentative_paiement_id"),
        type=Type.REMBOURSEMENT,
        statut=Statut.ECHOUE,
    )
    blocages = (
        MouvementSequestre.objects.filter(type=Type.BLOCAGE)
        .filter(Exists(remboursement_echoue))
        .exclude(Exists(remboursement_actif))
        .select_related("tentative_paiement")
    )
    for blocage in blocages.iterator():
        # Même montant que l'essai précédent : un remboursement partiel
        # (décision de litige) reste partiel.
        dernier_echec = (
            MouvementSequestre.objects.filter(
                tentative_paiement_id=blocage.tentative_paiement_id,
                type=Type.REMBOURSEMENT,
                statut=Statut.ECHOUE,
            )
            .order_by("-id")
            .first()
        )
        with transaction.atomic():
            Commande.objects.select_for_update().get(pk=blocage.commande_id)
            if rembourser_encaissement(
                blocage, "Nouvel essai de remboursement.", dernier_echec.montant
            ):
                bilan["remboursements"] += 1
    return bilan
