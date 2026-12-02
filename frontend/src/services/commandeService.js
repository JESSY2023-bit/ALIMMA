import { api } from './api';

// --- PANIER ---
export const fetchPanier = async () => {
  const { data } = await api.get('/panier');
  return data;
};

export const addToPanier = async ({ annonce_id, quantite = 1 }) => {
  const { data } = await api.post('/panier/articles', { annonce_id, quantite });
  return data;
};

export const updatePanierQuantity = async ({ annonce_id, quantite }) => {
  const { data } = await api.patch(`/panier/articles/${annonce_id}`, { quantite });
  return data;
};

export const removeFromPanier = async (annonce_id) => {
  const { data } = await api.delete(`/panier/articles/${annonce_id}`);
  return data;
};

export const clearPanier = async () => {
  await api.delete('/panier');
};

// --- COMMANDES ---
export const fetchCommandes = async (params = {}) => {
  const { data } = await api.get('/commandes', { params });
  return data;
};

export const fetchCommandeById = async (id) => {
  const { data } = await api.get(`/commandes/${id}`);
  return data;
};

export const createCommande = async (commandeData) => {
  const { data } = await api.post('/commandes', commandeData);
  return data;
};

// --- ACTIONS SUR LES COMMANDES ---
export const accepterCommande = async ({ id, motif }) => {
  const { data } = await api.post(`/commandes/${id}/accepter`, { motif });
  return data;
};

export const annulerCommande = async ({ id, motif }) => {
  const { data } = await api.post(`/commandes/${id}/annuler`, { motif });
  return data;
};

export const confirmerReception = async ({ id, motif }) => {
  const { data } = await api.post(`/commandes/${id}/confirmer-reception`, { motif });
  return data;
};

export const expedierCommande = async ({ id, motif }) => {
  const { data } = await api.post(`/commandes/${id}/expedier`, { motif });
  return data;
};

export const refuserCommande = async ({ id, motif }) => {
  const { data } = await api.post(`/commandes/${id}/refuser`, { motif });
  return data;
};