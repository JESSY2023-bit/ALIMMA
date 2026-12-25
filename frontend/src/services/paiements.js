// Paiement Mobile Money d'une commande (B1). Le front lance la demande, puis
// interroge le statut toutes les 5 s jusqu'à « paye » ou « echoue ».
import { api, corps } from './api';

/** Lance (ou relance) l'invite USSD → 202 PaiementStatut. */
export const payerCommande = ({ id, telephone, operateur }) =>
  api.post(`/commandes/${id}/paiement`, { telephone, operateur }).then(corps);

/** Statut courant du paiement (PaiementStatut). */
export const statutPaiement = (id) => api.get(`/commandes/${id}/paiement`).then(corps);

/**
 * [Développement] Simule la réponse de l'opérateur : « succes », « echec » ou
 * « expiration ». Le backend répond 404 en production : les boutons ne sont
 * affichés qu'en dev, ou si VITE_PAIEMENT_SIMULE vaut « true » (démo investisseurs).
 */
export const simulerPaiement = ({ reference, resultat }) =>
  api.post(`/dev/paiements/${encodeURIComponent(reference)}/simuler`, { resultat }).then(corps);

/** Vrai si l'écran doit proposer les boutons de simulation. */
export const simulationDisponible = () =>
  import.meta.env.DEV || import.meta.env.VITE_PAIEMENT_SIMULE === 'true';
