// Espace vendeur : séquestre et reversements (B2).
import { api, corps } from './api';

/** Relevé paginé { count, next, previous, results: Reversement[] }. */
export const listerReversements = (page = 1) => api.get('/vendeur/reversements', { params: { page } }).then(corps);

/** Compte de reversement (numéro masqué). 404 tant qu'aucun compte n'est enregistré. */
export const lireCompteReversement = () => api.get('/vendeur/compte-reversement').then(corps);

/** Envoie le code SMS nécessaire pour créer ou modifier le compte (202). */
export const demanderCodeCompte = () => api.post('/vendeur/compte-reversement/code').then(corps);

/** Crée ou remplace le compte : { operateur, numero, nom_titulaire, code }. */
export const enregistrerCompteReversement = (payload) => api.put('/vendeur/compte-reversement', payload).then(corps);
