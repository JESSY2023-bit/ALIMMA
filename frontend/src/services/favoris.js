// Favoris (D3) : annonces mises de côté par le compte connecté.
import { api, corps } from './api';

/** Une page de favoris : { count, next, previous, results } (annonces actives, 20 par page). */
export const listerFavoris = (page = 1) => api.get('/favoris', { params: { page } }).then(corps);

/**
 * Tous les favoris, page après page. Utilisé pour savoir quels cœurs allumer :
 * les annonces ne disent pas si elles sont en favori.
 */
export const tousLesFavoris = async () => {
  const annonces = [];
  for (let page = 1; page <= 25; page += 1) {
    const { results = [], next } = await listerFavoris(page);
    annonces.push(...results);
    if (!next) break;
  }
  return annonces;
};

/** Ajout (idempotent, 204). 422 si l'annonce n'est plus en vente. */
export const ajouterFavori = (annonceId) => api.post('/favoris', { annonce_id: annonceId });

/** Retrait (idempotent, 204). */
export const retirerFavori = (annonceId) => api.delete(`/favoris/${annonceId}`);
