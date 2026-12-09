// Constantes et helpers partagés par le tunnel d'achat direct et le suivi de commande.

// Valeurs de `mode_paiement` acceptées par l'API (enum de CommandeCreateRequest).
export const MODE_PAIEMENT_COD = 'cod';
export const MODE_PAIEMENT_MOMO = 'mobile_money';
export const MODE_REMISE_DEFAUT = 'main_propre';

export const formatFcfa = (n = 0) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n) || 0).replace(/\u202f/g, ' ')} FCFA`;

export const estimationLivraison = (offsetDays = 2) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
};

// Adresse mémorisée pour que « un clic suffit » à la commande suivante.
const ADDR_KEY = 'alimma_adresse_livraison';
export const loadAdresse = () => {
  try { return JSON.parse(localStorage.getItem(ADDR_KEY)) || null; } catch { return null; }
};
export const saveAdresse = (a) => {
  try { localStorage.setItem(ADDR_KEY, JSON.stringify(a)); } catch { /* stockage indisponible */ }
};

// Code promo saisi dans le tunnel, conservé le temps de l'onglet. L'API n'expose pas de route de
// validation : le code est contrôlé par POST /commandes (champ code_promo).
const PROMO_KEY = 'alimma_code_promo';
export const loadPromo = () => { try { return sessionStorage.getItem(PROMO_KEY) || ''; } catch { return ''; } };
export const savePromo = (code) => {
  try { code ? sessionStorage.setItem(PROMO_KEY, code) : sessionStorage.removeItem(PROMO_KEY); } catch { /* noop */ }
};

/**
 * Numéro de commande affiché (format des maquettes : ALM-AAAA-NNNNN).
 * L'API n'expose que l'id : le numéro en est dérivé, il n'est pas stocké.
 */
export const numeroCommande = (c) =>
  `ALM-${c?.created_at ? new Date(c.created_at).getFullYear() : new Date().getFullYear()}-${String(c?.id ?? 0).padStart(5, '0')}`;

/** Numéro de litige affiché (LIT-AAAA-NNNN). */
export const numeroLitige = (l) =>
  `LIT-${l?.created_at ? new Date(l.created_at).getFullYear() : new Date().getFullYear()}-${String(l?.id ?? 0).padStart(4, '0')}`;
