// Constantes et helpers partagés par le panier, le tunnel et le suivi de commande.

/**
 * Valeur envoyée à l'API pour « paiement à la livraison ».
 * ⚠️ Swagger ne liste que "mobile_money" ; "cash" est la valeur que votre API a acceptée
 * lors de vos essais. Si le backend change, ce serait le seul endroit à modifier.
 */
export const MODE_PAIEMENT_COD = 'cash';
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

// Code promo saisi dans le panier, repris au tunnel. L'API n'expose pas de route de
// validation : le code est contrôlé par POST /commandes (champ code_promo).
const PROMO_KEY = 'alimma_code_promo';
export const loadPromo = () => { try { return sessionStorage.getItem(PROMO_KEY) || ''; } catch { return ''; } };
export const savePromo = (code) => {
  try { code ? sessionStorage.setItem(PROMO_KEY, code) : sessionStorage.removeItem(PROMO_KEY); } catch { /* noop */ }
};

export const numeroCommande = (c) =>
  c?.numero || c?.reference ||
  `ALM-${c?.created_at ? new Date(c.created_at).getFullYear() : new Date().getFullYear()}-${String(c?.id ?? 0).padStart(5, '0')}`;
