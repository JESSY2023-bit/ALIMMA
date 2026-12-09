// Authentification et compte (routes /v1/auth/* et /v1/utilisateurs/*).
// Les noms de champs sont ceux de docs/openapi.yaml.
import { api, corps } from './api';

/** Inscription → 201 { otp_requis: true, telephone } ; un SMS part vers ce numéro. */
export const inscrire = (payload) => api.post('/auth/inscription', payload).then(corps);

/**
 * Connexion par téléphone (+237…) ou e-mail.
 * → { otp_requis: false, access_token, refresh_token, utilisateur }.
 * Téléphone non vérifié : 401 avec le message « Veuillez vérifier votre numéro… ».
 */
export const connecter = ({ identifiant, password }) => api.post('/auth/login', { identifiant, password }).then(corps);

/** Vérifie le code SMS reçu après l'inscription → { telephone_verifie: true }. */
export const verifierOtp = ({ telephone, code }) => api.post('/auth/verify-otp', { telephone, code }).then(corps);

/** Renvoie un code (réponse identique que le numéro existe ou non). */
export const renvoyerOtp = (telephone) => api.post('/auth/renvoyer-otp', { telephone }).then(corps);

/** Mot de passe oublié, étape 1 : code envoyé par SMS. */
export const demanderReinitialisation = (telephone) => api.post('/auth/mot-de-passe-oublie', { telephone }).then(corps);

/** Étape 2 : vérifie le code → { reset_token } valable 10 minutes. */
export const verifierCodeReinitialisation = ({ telephone, code }) =>
  api.post('/auth/mot-de-passe-oublie/verifier', { telephone, code }).then(corps);

/** Étape 3 : nouveau mot de passe ; toutes les sessions sont révoquées (204). */
export const reinitialiserMotDePasse = ({ reset_token, password }) =>
  api.post('/auth/mot-de-passe-oublie/reinitialiser', { reset_token, password }).then(corps);

/** Déconnexion : le refresh token est blacklisté côté serveur (204). */
export const deconnecter = (refresh_token) => api.post('/auth/logout', { refresh_token }).then(corps);

/** Profil complet de l'utilisateur connecté (ProfilUtilisateur). */
export const monProfil = () => api.get('/utilisateurs/moi').then(corps);

/** Modifie nom / e-mail / photo. `payload` peut être un FormData (photo). */
export const modifierProfil = (payload) => api.patch('/utilisateurs/moi', payload).then(corps);

/** Change le mot de passe (204). */
export const changerMotDePasse = ({ ancien_mot_de_passe, nouveau_mot_de_passe }) =>
  api.put('/utilisateurs/moi/mot-de-passe', { ancien_mot_de_passe, nouveau_mot_de_passe }).then(corps);

/** Profil public d'un vendeur (404 s'il n'a aucune annonce). */
export const profilPublic = (id) => api.get(`/utilisateurs/${id}`).then(corps);
