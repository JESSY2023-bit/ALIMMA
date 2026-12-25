// Rôles renvoyés par l'API (enum `role` de docs/openapi.yaml) et page d'accueil
// de chacun après connexion. Source unique : AuthContext et PublicOnlyRoute
// lisent cette table, pour ne pas la dupliquer.
export const ROLES = {
  UTILISATEUR: 'utilisateur',
  VENDEUR_PRO: 'vendeur_pro',
  LIVREUR: 'livreur',
  MODERATEUR: 'moderateur',
  ADMINISTRATEUR: 'administrateur',
};

export const ROLE_HOME = {
  administrateur: '/admin',
  moderateur: '/admin/litiges',
  vendeur_pro: '/',
  livreur: '/',
  utilisateur: '/',
};

/** Page d'accueil d'un rôle (accueil public par défaut). */
export const homeForRole = (role) => ROLE_HOME[role] ?? '/';
