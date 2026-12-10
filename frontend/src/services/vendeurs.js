// src/services/vendeurs.js — profil public d'un vendeur (D-015). Routes publiques.
import { api } from './api';

/** GET /v1/utilisateurs/{id} → {id, nom, photo_url, note_moyenne, nb_avis, date_inscription}.
 *  404 si le compte n'a aucune annonce (profil pas encore visible). */
export const fetchProfilPublic = async (id) => {
  const { data } = await api.get(`/utilisateurs/${id}`);
  return data;
};

// Les avis du vendeur : avisVendeur() dans services/social.js.

/** Annonces actives du vendeur : GET /v1/annonces?vendeur_id= → {data, pagination}.
 *  Appel direct (pas fetchAnnonces) : son repli en cas de 422 montrerait toutes les annonces. */
export const fetchAnnoncesVendeur = async (id, page = 1) => {
  const { data } = await api.get('/annonces', { params: { vendeur_id: id, page, par_page: 12 } });
  return data;
};

/** Suivre / ne plus suivre : 204, idempotents. 401 non connecté, 422 soi-même, 404 sans annonce. */
export const suivreVendeur = (id) => api.post(`/follows/${id}`);
export const nePlusSuivreVendeur = (id) => api.delete(`/follows/${id}`);
