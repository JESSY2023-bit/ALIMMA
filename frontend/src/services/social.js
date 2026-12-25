// Avis et signalements (B5).
import { api, corps } from './api';

/** Acheteur d'une commande « terminee » : { commande_id, note 1-5, commentaire? }. */
export const laisserAvis = (payload) => api.post('/avis', payload).then(corps);

/** Avis reçus par un vendeur : { count, next, previous, results }. Public. */
export const avisVendeur = (vendeurId, page = 1) =>
  api.get(`/utilisateurs/${vendeurId}/avis`, { params: { page } }).then(corps);

/** Signale une annonce, un compte ou un avis : { type, cible_id, motif, description? }. 409 REPORT_EXISTS. */
export const signaler = (payload) => api.post('/signalements', payload).then(corps);

/** Modération : file des signalements (statut « ouverts » ou « traites »). */
export const fileSignalements = ({ statut = 'ouverts', type } = {}) =>
  api.get('/moderation/signalements', { params: { statut, type: type || undefined } }).then(corps);

/** Modération : { action: masquer|suspendre|classer, motif }. */
export const traiterSignalement = ({ id, action, motif }) =>
  api.post(`/moderation/signalements/${id}/traiter`, { action, motif }).then(corps);
