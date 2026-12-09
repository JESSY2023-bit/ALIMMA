// src/services/api.js — client HTTP unique de l'application.
// Rôle : URL de base, ajout du jeton JWT, rafraîchissement automatique sur 401,
// et signal « session expirée » quand le rafraîchissement échoue.
import axios from 'axios';

// URL de l'API lue dans l'environnement Vite (voir .env.example).
// En local, « /v1 » passe par le proxy de Vite vers Django ; en production,
// Vercel fournit l'URL complète (ex. https://alimma.onrender.com/v1).
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// ============================================================
// JETONS
// Stockés dans localStorage (voir docs/FRONTEND.md § Sécurité pour la limite
// connue et la parade prévue après le MVP : refresh token en cookie HttpOnly).
// ============================================================

const ACCESS_KEY = 'access_token';
const REFRESH_KEY = 'refresh_token';

export const getAccessToken = () => localStorage.getItem(ACCESS_KEY);
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

export const setTokens = ({ access_token, refresh_token }) => {
  if (access_token) localStorage.setItem(ACCESS_KEY, access_token);
  if (refresh_token) localStorage.setItem(REFRESH_KEY, refresh_token);
};

export const clearTokens = () => {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
};

// ============================================================
// SESSION EXPIRÉE
// api.js ne connaît pas React : il prévient l'application par un événement,
// et AuthContext décide quoi faire (vider la session, afficher l'écran D-113).
// ============================================================

export const SESSION_EXPIREE = 'alimma:session-expiree';

const signalerSessionExpiree = () => {
  clearTokens();
  window.dispatchEvent(new Event(SESSION_EXPIREE));
};

// Routes d'authentification : un 401 y signifie « identifiants refusés »,
// pas « jeton expiré ». On ne tente donc jamais de rafraîchissement dessus.
const ROUTES_SANS_REFRESH = ['/auth/login', '/auth/refresh', '/auth/inscription', '/auth/verify-otp', '/auth/mot-de-passe-oublie'];
const estRouteAuth = (url = '') => ROUTES_SANS_REFRESH.some((r) => url.startsWith(r));

// ============================================================
// REQUÊTE : ajout automatique du JWT
// ============================================================

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Pour un envoi de fichiers, axios doit calculer lui-même la frontière multipart.
  if (config.data instanceof FormData) delete config.headers['Content-Type'];
  return config;
});

// ============================================================
// RÉPONSE : rafraîchissement automatique sur 401
// Plusieurs requêtes peuvent échouer en même temps : une seule rafraîchit,
// les autres attendent dans la file puis repartent avec le nouveau jeton.
// ============================================================

let rafraichissementEnCours = null;

async function rafraichir() {
  const refresh_token = getRefreshToken();
  if (!refresh_token) throw new Error('Aucun refresh token');
  // Instance axios « nue » : passer par `api` relancerait cet intercepteur en boucle.
  const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token });
  setTokens(data);
  return data.access_token;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    // Erreur réseau (pas de réponse) : rien à rafraîchir.
    if (!error.response || !original) return Promise.reject(error);

    const doitRafraichir = error.response.status === 401
      && !original._retry
      && !estRouteAuth(original.url)
      && Boolean(getRefreshToken());

    if (!doitRafraichir) {
      // 401 sans refresh token alors qu'on se croyait connecté : session perdue.
      if (error.response.status === 401 && getAccessToken() && !estRouteAuth(original.url)) {
        signalerSessionExpiree();
      }
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      rafraichissementEnCours ??= rafraichir().finally(() => { rafraichissementEnCours = null; });
      const token = await rafraichissementEnCours;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch {
      // Refresh expiré, révoqué ou compte suspendu : la session est terminée.
      signalerSessionExpiree();
      return Promise.reject(error);
    }
  },
);

/** Renvoie le corps d'une réponse axios (raccourci des services). */
export const corps = (response) => response.data;
