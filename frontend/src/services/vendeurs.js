// src/services/vendeurs.js — profil public d'un vendeur (D-015). Routes publiques.
import { api } from './api';

/** GET /v1/utilisateurs/{id} → {id, nom, photo_url, note_moyenne, nb_avis, date_inscription}.
 *  404 si le compte n'a aucune annonce (profil pas encore visible). */
export const fetchProfilPublic = async (id) => {
  const { data } = await api.get(`/utilisateurs/${id}`);
  return data;
};

/** GET /v1/utilisateurs/{id}/avis?page= → {count, next, results: Avis[]}, du plus récent au plus ancien. */
export const fetchAvisVendeur = async (id, page = 1) => {
  const { data } = await api.get(`/utilisateurs/${id}/avis`, { params: { page } });
  return data;
};
