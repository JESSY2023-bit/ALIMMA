// Commandes en achat direct : une commande = une annonce = un vendeur.
// Le panier multi-vendeurs est gelé côté backend (hors MVP) : aucune route
// /panier n'est appelée par le front.
import { api, corps } from './api';

/**
 * Mes commandes. `role` : « acheteur » (mes achats) ou « vendeur » (mes ventes).
 * L'API renvoie un tableau ; on accepte aussi une forme paginée par prudence.
 */
export const listerCommandes = async ({ role, statut, page } = {}) => {
  const data = await api.get('/commandes', { params: { role, statut: statut || undefined, page } }).then(corps);
  return Array.isArray(data) ? data : data?.results ?? data?.data ?? [];
};

export const lireCommande = (id) => api.get(`/commandes/${id}`).then(corps);

/**
 * Passe une commande (CommandeCreateRequest). Erreurs utiles :
 * 403 STAFF_CANNOT_ORDER / PHONE_NOT_VERIFIED, 409 annonce plus disponible.
 */
export const creerCommande = (payload) => api.post('/commandes', payload).then(corps);

// Actions du cycle de vie : chaque route renvoie la commande à jour (avec historique).
export const accepterCommande = (id) => api.post(`/commandes/${id}/accepter`).then(corps);
export const refuserCommande = ({ id, motif }) => api.post(`/commandes/${id}/refuser`, { motif }).then(corps);
export const annulerCommande = (id) => api.post(`/commandes/${id}/annuler`).then(corps);
export const expedierCommande = (id) => api.post(`/commandes/${id}/expedier`).then(corps);
/** Vendeur (ou livreur) : remise avec le code à 4 chiffres donné par l'acheteur → « livree ». */
export const remettreCommande = ({ id, code_remise }) => api.post(`/commandes/${id}/remettre`, { code_remise }).then(corps);
export const confirmerReception = (id) => api.post(`/commandes/${id}/confirmer-reception`).then(corps);
