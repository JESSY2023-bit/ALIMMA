// Litiges (B4) : ouverture par l'acheteur, réponse du vendeur, décision du modérateur.
import { api, corps } from './api';

// Construit un multipart avec les photos (5 au plus), comme l'attend l'API.
function formulaire(champs, photos = []) {
  const fd = new FormData();
  Object.entries(champs).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v); });
  photos.forEach((f) => fd.append('photos', f));
  return fd;
}

/** Acheteur : ouvre un litige sur une commande « livree » (72 h max). */
export const ouvrirLitige = ({ commandeId, motif, description, photos }) =>
  api.post(`/commandes/${commandeId}/litige`, formulaire({ motif, description }, photos)).then(corps);

/** Mes litiges (acheteur ou vendeur), du plus récent au plus ancien. */
export const mesLitiges = () => api.get('/litiges').then(corps);

export const lireLitige = (id) => api.get(`/litiges/${id}`).then(corps);

/** Vendeur : réponse unique sous 48 h. */
export const repondreLitige = ({ id, texte, photos }) =>
  api.post(`/litiges/${id}/reponse`, formulaire({ texte }, photos)).then(corps);

/** Modération : file des litiges (« ouverts » ou « resolus »). */
export const fileLitiges = (statut = 'ouverts') => api.get('/moderation/litiges', { params: { statut } }).then(corps);

/** Modération : décision { issue: vendeur|acheteur|partiel, montant_rembourse?, motif }. */
export const trancherLitige = ({ id, ...decision }) => api.post(`/moderation/litiges/${id}/decision`, decision).then(corps);
