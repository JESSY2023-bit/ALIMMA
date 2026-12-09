// Statuts de l'API → libellé et ton du badge, d'après le guide de handoff
// des maquettes (D-103 § 4 « Statuts API → composant badge »).
// Un statut est toujours montré par une icône + un libellé, jamais par la couleur seule.

export const STATUT_ANNONCE = {
  en_attente_moderation: { label: 'En attente', tone: 'warning', icon: 'schedule' },
  active: { label: 'Active', tone: 'success', icon: 'check_circle' },
  reservee: { label: 'Réservée', tone: 'info', icon: 'lock' },
  en_pause: { label: 'En pause', tone: 'neutral', icon: 'pause_circle' },
  rejetee: { label: 'Rejetée', tone: 'error', icon: 'block' },
  vendue: { label: 'Vendue', tone: 'primary', icon: 'sell' },
  expiree: { label: 'Expirée', tone: 'neutral', icon: 'event_busy' },
};

export const STATUT_COMMANDE = {
  attente_paiement: { label: 'Attente de paiement', tone: 'warning', icon: 'hourglass_top' },
  attente_vendeur: { label: 'À accepter', tone: 'warning', icon: 'schedule' },
  acceptee: { label: 'Acceptée', tone: 'primary', icon: 'task_alt' },
  expediee: { label: 'Expédiée', tone: 'primary', icon: 'local_shipping' },
  livree: { label: 'Remise · 72 h', tone: 'success', icon: 'inventory_2' },
  echec_livraison: { label: 'Échec de remise', tone: 'error', icon: 'report' },
  litige: { label: 'Litige', tone: 'error', icon: 'gavel' },
  terminee: { label: 'Terminée · payée', tone: 'success', icon: 'check_circle' },
  annulee: { label: 'Annulée', tone: 'neutral', icon: 'cancel' },
  remboursee: { label: 'Remboursée', tone: 'neutral', icon: 'undo' },
};

export const STATUT_LITIGE = {
  ouvert: { label: 'Ouvert · attente vendeur', tone: 'warning', icon: 'schedule' },
  en_examen: { label: 'En examen', tone: 'info', icon: 'gavel' },
  resolu_vendeur: { label: 'Tranché pour le vendeur', tone: 'neutral', icon: 'storefront' },
  resolu_acheteur: { label: 'Remboursé', tone: 'success', icon: 'undo' },
  resolu_partiel: { label: 'Remboursement partiel', tone: 'success', icon: 'percent' },
};

export const MOTIF_LITIGE = {
  non_recu: { label: 'Article non reçu', hint: 'Rien ne m’a été remis', icon: 'inventory' },
  non_conforme: { label: 'Non conforme à l’annonce', hint: 'État, caractéristiques, accessoires', icon: 'rule' },
  endommage: { label: 'Endommagé', hint: 'Abîmé à la remise ou ne fonctionne pas', icon: 'broken_image' },
  autre: { label: 'Autre', hint: 'Expliquez-nous la situation', icon: 'help' },
};

export const STATUT_REVERSEMENT = {
  en_attente: { label: 'En attente', tone: 'warning', icon: 'schedule' },
  effectue: { label: 'Reversé', tone: 'success', icon: 'check_circle' },
  echoue: { label: 'Échec, nouvel essai', tone: 'error', icon: 'error' },
};

export const OPERATEURS = {
  mtn: { label: 'MTN Mobile Money', court: 'MTN MoMo', badge: 'MoMo', tone: 'mtn' },
  orange: { label: 'Orange Money', court: 'Orange Money', badge: 'OM', tone: 'om' },
};

export const MODE_REMISE = {
  main_propre: { label: 'Remise en main propre', icon: 'handshake' },
  livraison_vendeur: { label: 'Livraison par le vendeur', icon: 'local_shipping' },
};

/** Statut inconnu (nouvelle valeur côté API) : on l'affiche tel quel, en neutre. */
const inconnu = (valeur) => ({ label: valeur || '—', tone: 'neutral', icon: 'help' });

export const statutAnnonce = (v) => STATUT_ANNONCE[v] ?? inconnu(v);
export const statutCommande = (v) => STATUT_COMMANDE[v] ?? inconnu(v);
export const statutLitige = (v) => STATUT_LITIGE[v] ?? inconnu(v);
export const statutReversement = (v) => STATUT_REVERSEMENT[v] ?? inconnu(v);
