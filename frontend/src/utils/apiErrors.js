// Lecture des erreurs de l'API ALIMMA.
// Toutes les erreurs ont le format { code, message } ; une 422 ajoute
// details = { champ: ["message", …] } (voir le schéma « Erreur » d'openapi.yaml).

/** Message de repli quand le serveur ne répond pas ou plante (5xx). */
export const MESSAGE_RESEAU = 'Connexion impossible pour le moment. Vérifiez votre réseau puis réessayez.';

/**
 * Normalise n'importe quelle erreur (axios ou autre) en
 * { status, code, message, details }. `status` vaut 0 sans réponse (réseau).
 */
export function apiError(error) {
  const response = error?.response;
  if (!response) return { status: 0, code: 'NETWORK_ERROR', message: MESSAGE_RESEAU, details: {} };
  const data = response.data && typeof response.data === 'object' ? response.data : {};
  return {
    status: response.status,
    code: data.code || (response.status >= 500 ? 'SERVER_ERROR' : 'API_ERROR'),
    message: response.status >= 500 ? MESSAGE_RESEAU : data.message || 'Une erreur est survenue.',
    details: data.details && typeof data.details === 'object' ? data.details : {},
  };
}

/** Message lisible à afficher (toast, bandeau), avec un repli propre à l'écran. */
export function apiMessage(error, fallback) {
  const e = apiError(error);
  if (e.status === 0 || e.status >= 500) return MESSAGE_RESEAU;
  return e.message || fallback || 'Une erreur est survenue.';
}

/** Code métier de l'erreur (ex. « PAYMENT_EXPIRED »), ou null. */
export const apiCode = (error) => (error?.response ? apiError(error).code : null);

/** Premier message d'erreur d'un champ donné (422), ou undefined. */
export const fieldError = (error, field) => {
  const v = apiError(error).details[field];
  // Le backend envoie une liste de messages ; on accepte aussi une simple chaîne.
  return Array.isArray(v) ? v[0] : v || undefined;
};

/**
 * Erreurs 422 : chaque erreur de champ s'affiche sous le champ concerné du
 * formulaire react-hook-form, et le focus va au premier champ en erreur.
 * `map` renomme les champs API → champs du formulaire (ex. { code_parrainage_utilise: "codeParrainage" }).
 * Retourne true si au moins une erreur de champ a été appliquée.
 */
export function applyApiFieldErrors(error, setError, setFocus, map = {}) {
  const entries = Object.entries(apiError(error).details).filter(([key]) => key !== 'non_field_errors');
  if (!entries.length) return false;
  entries.forEach(([key, messages]) => {
    setError(map[key] ?? key, { type: 'server', message: Array.isArray(messages) ? messages[0] : String(messages) });
  });
  setFocus?.(map[entries[0][0]] ?? entries[0][0]);
  return true;
}

/** Erreur serveur (5xx) ou réseau : on garde les saisies et on propose « Réessayer ». */
export const isNetworkOrServerError = (error) => !error?.response || error.response.status >= 500;
