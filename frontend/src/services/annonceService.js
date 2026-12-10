import { api } from './api';

export const fetchAnnonces = async (params = { page: 1, par_page: 12 }) => {
  try {
    const { data } = await api.get('/annonces', { params });
    return data;
  } catch (err) {
    if (err.response?.status !== 422) throw err;
    // Paramètre de filtre refusé par l'API : on récupère une grande page, le filtrage se fait côté client
    const { data } = await api.get('/annonces', { params: { page: 1, par_page: 100 } });
    return data;
  }
};

// --- READ (Détail) ---
export const fetchAnnonceById = async (id) => {
  const { data } = await api.get(`/annonces/${id}`);
  return data;
};

// --- READ (Recherche sur la Carte) ---
export const fetchAnnoncesCarte = async (params = {}) => {
  // params: latitude, longitude, rayon, categorie_id...
  const { data } = await api.get('/annonces/carte', { params });
  return data;
};

// --- READ (Suggestions pour l'autocomplétion) ---
export const fetchSuggestionsRecherche = async (q) => {
  if (!q || q.length < 2) return { categories: [], annonces: [] };
  // On utilise /annonces pour récupérer des annonces correspondantes rapidement
  const { data } = await api.get('/annonces', { params: { q, par_page: 5 } });
  return data; // À adapter selon la vraie réponse de ton API
};

// --- READ (Mes annonces) ---
export const fetchMyAnnonces = async () => {
  const { data } = await api.get('/utilisateurs/moi/annonces');
  return data;
};

// --- READ (Similaires) ---
export const fetchSimilarAnnonces = async (categorie_id, excludeId) => {
  const { data } = await api.get('/annonces', { 
    params: { categorie_id, par_page: 6 } 
  });
  if (data && data.data) {
    data.data = data.data.filter(a => a.id !== excludeId);
  }
  return data;
};

// ... les read ...
export const createAnnonce = async (formData) => {
  const { data } = await api.post('/annonces', formData);
  return data;
};

// --- UPDATE ---
export const updateAnnonce = async ({ id, formData }) => {
  // ✅ Pareil pour l'update
  const { data } = await api.patch(`/annonces/${id}`, formData);
  return data;
};

// --- DELETE ---
export const deleteAnnonce = async (id) => {
  const { data } = await api.delete(`/annonces/${id}`);
  return data;
};

// --- PAUSE / RESUME ---
export const togglePauseAnnonce = async (id) => {
  const { data } = await api.post(`/annonces/${id}/pause`, {});
  return data;
};
/**
 * GET /v1/annonces/{id}/contact → { vendeur_nom, telephone, whatsapp_url } (D-032).
 * Le numéro n'est jamais dans l'annonce : on ne l'appelle qu'au clic sur « Contacter ».
 * 401 non connecté · 403 téléphone non vérifié · 404 plus en vente · 429 plus de 30 demandes par jour.
 */
export const fetchContactVendeur = async (id) => {
  const { data } = await api.get(`/annonces/${id}/contact`);
  return data;
};
