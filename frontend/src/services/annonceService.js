

// import { api } from './api';

// // Liste des annonces (déjà existant)
// export const fetchAnnonces = async (params = { page: 1, par_page: 12 }) => {
//   const { data } = await api.get('/annonces', { params });
//   return data;
// };

// // ✨ Détail d'une annonce
// export const fetchAnnonceById = async (id) => {
//   const { data } = await api.get(`/annonces/${id}`);
//   return data;
// };

// // ✨ Annonces similaires (basé sur la catégorie)
// export const fetchSimilarAnnonces = async (categorie_id, excludeId) => {
//   // On demande la même catégorie, on filtre l'annonce actuelle côté client
//   const { data } = await api.get('/annonces', { 
//     params: { categorie_id, par_page: 6 } 
//   });
  
//   // On s'assure que l'annonce actuelle n'est pas dans les suggestions
//   if (data && data.data) {
//     data.data = data.data.filter(a => a.id !== excludeId);
//   }
//   return data;
// };


import { api } from './api';

// --- READ (Liste) ---
export const fetchAnnonces = async (params = { page: 1, par_page: 12 }) => {
  const { data } = await api.get('/annonces', { params });
  return data;
};

// --- READ (Détail) ---
export const fetchAnnonceById = async (id) => {
  const { data } = await api.get(`/annonces/${id}`);
  return data;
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