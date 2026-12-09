"""Gabarits courts, relus et localisés des notifications transactionnelles."""

GABARITS = {
    "annonce_validee": {
        "fr": "ALIMMA : votre annonce « {titre} » est validée.",
        "en": "ALIMMA: your listing “{titre}” was approved.",
    },
    "annonce_rejetee": {
        "fr": "ALIMMA : votre annonce « {titre} » est rejetée. Motif : {motif}",
        "en": "ALIMMA: your listing “{titre}” was rejected. Reason: {motif}",
    },
    "role_modifie": {
        "fr": "ALIMMA : votre rôle est maintenant « {role} ».",
        "en": "ALIMMA: your role is now “{role}”.",
    },
    "commande_statut": {
        "fr": "ALIMMA : la commande #{commande_id} est {statut}.",
        "en": "ALIMMA: order #{commande_id} is now {statut}.",
    },
    # --- Séquestre et reversements (B2) ---
    "reversement_effectue": {
        "fr": "ALIMMA : {montant} FCFA de la vente #{commande_id} ont été versés "
        "sur votre compte.",
        "en": "ALIMMA: {montant} FCFA from sale #{commande_id} was sent to your account.",
    },
    "remboursement_effectue": {
        "fr": "ALIMMA : {montant} FCFA de la commande #{commande_id} vous ont été remboursés.",
        "en": "ALIMMA: {montant} FCFA from order #{commande_id} was refunded to you.",
    },
    "compte_reversement_requis": {
        "fr": "ALIMMA : {montant} FCFA vous attendent. Ajoutez votre compte de "
        "reversement dans l'application pour les recevoir.",
        "en": "ALIMMA: {montant} FCFA is waiting for you. Add your payout account "
        "in the app to receive it.",
    },
    "compte_reversement_modifie": {
        "fr": "ALIMMA : votre compte de reversement est maintenant {operateur} ***{fin_numero}. "
        "Pas vous ? Contactez le support immédiatement.",
        "en": "ALIMMA: your payout account is now {operateur} ***{fin_numero}. "
        "Not you? Contact support immediately.",
    },
    "alerte_sequestre": {
        "fr": "ALIMMA admin : {message}",
        "en": "ALIMMA admin: {message}",
    },
    # --- Litiges (B4) ---
    "litige_ouvert": {
        "fr": "ALIMMA : l'acheteur a ouvert un litige sur la commande #{commande_id}. "
        "Répondez sous 48 h dans l'application.",
        "en": "ALIMMA: the buyer opened a dispute on order #{commande_id}. "
        "Reply within 48 h in the app.",
    },
    "litige_a_examiner": {
        "fr": "ALIMMA modération : nouveau litige à examiner (commande #{commande_id}).",
        "en": "ALIMMA moderation: new dispute to review (order #{commande_id}).",
    },
    "litige_reponse": {
        "fr": "ALIMMA : le vendeur a répondu à votre litige (commande #{commande_id}). "
        "La modération va trancher.",
        "en": "ALIMMA: the seller answered your dispute (order #{commande_id}). "
        "Moderation will decide.",
    },
    "litige_tranche_vendeur": {
        "fr": "ALIMMA : litige de la commande #{commande_id} tranché en faveur du vendeur.",
        "en": "ALIMMA: dispute on order #{commande_id} decided in favour of the seller.",
    },
    "litige_tranche_acheteur": {
        "fr": "ALIMMA : litige de la commande #{commande_id} tranché en faveur de "
        "l'acheteur, remboursé de {montant} FCFA.",
        "en": "ALIMMA: dispute on order #{commande_id} decided for the buyer, "
        "refunded {montant} FCFA.",
    },
    "litige_tranche_partiel": {
        "fr": "ALIMMA : litige de la commande #{commande_id} tranché : {montant} FCFA "
        "remboursés à l'acheteur, le reste versé au vendeur.",
        "en": "ALIMMA: dispute on order #{commande_id} decided: {montant} FCFA refunded "
        "to the buyer, the rest paid to the seller.",
    },
    "otp": {
        "fr": "ALIMMA : votre code de vérification est {code}. Valable {duree_minutes} min.",
        "en": "ALIMMA: your verification code is {code}. Valid for {duree_minutes} min.",
    },
}


def rendre_gabarit(gabarit, contexte, langue="fr"):
    """Retourne le texte localisé en limitant strictement un SMS à 160 caractères."""
    try:
        texte = GABARITS[gabarit].get(langue, GABARITS[gabarit]["fr"])
    except KeyError as exc:
        raise ValueError("Gabarit de notification inconnu.") from exc
    return texte.format(**contexte)[:160]
