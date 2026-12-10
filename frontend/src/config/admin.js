// src/config/admin.js — constantes du back-office (une seule source de vérité)

export const ADMIN_ROLES = ["admin", "administrateur"];
// Le back-office s'ouvre aussi aux modérateurs, limités aux écrans de modération.
export const MODERATION_ROLES = ["moderateur"];
export const BACKOFFICE_ROLES = [...ADMIN_ROLES, ...MODERATION_ROLES];
export const estAdmin = (role) => ADMIN_ROLES.includes(role);

/**
 * Données de démonstration. Ces écrans n'ont pas (encore) d'endpoint dans l'API :
 * tant que le flag vaut true, le service renvoie des données fictives et la page affiche
 * le badge « Données de démonstration ». Passez le flag à false quand l'endpoint existe
 * (les chemins sont listés dans src/services/admin.js → ENDPOINTS).
 */
// Écrans encore sur données de démonstration (pas de route de lecture côté API).
export const MOCK = {
  promotions: true,
};

/* ---------- Navigation ---------- */
// `moderation: true` : visible aussi par un modérateur. Les autres entrées sont réservées aux administrateurs.
export const ADMIN_NAV = [
  { to: "/admin", end: true, label: "Tableau de bord", icon: "dashboard" },
  { to: "/admin/utilisateurs", label: "Utilisateurs", icon: "group" },
  { to: "/admin/categories", label: "Catégories", icon: "category" },
  { to: "/admin/moderation", label: "Annonces à modérer", icon: "fact_check", moderation: true },
  { to: "/admin/litiges", label: "Litiges", icon: "gavel", moderation: true },
  { to: "/admin/signalements", label: "Signalements", icon: "flag", moderation: true },
  { to: "/admin/promotions", label: "Promotions", icon: "sell" },
  { to: "/admin/journal", label: "Journal de modération", icon: "history" },
  { to: "/admin/parametres", label: "Paramètres", icon: "settings" },
];

/** Entrées de navigation visibles pour un rôle. */
export const navPourRole = (role) => (estAdmin(role) ? ADMIN_NAV : ADMIN_NAV.filter((i) => i.moderation));

/** Titre de page (barre mobile + fil d'Ariane) selon le chemin. */
export const ADMIN_TITLES = {
  "/admin": "Tableau de bord",
  "/admin/utilisateurs": "Utilisateurs",
  "/admin/categories": "Catégories",
  "/admin/moderation": "Annonces à modérer",
  "/admin/litiges": "Litiges",
  "/admin/promotions": "Promotions",
  "/admin/journal": "Journal de modération",
  "/admin/parametres": "Paramètres",
  "/admin/signalements": "Signalements",
  "/admin/commandes": "Commandes",
};

/* ---------- Pagination ---------- */
export const PAGE_SIZES = { users: 10, moderation: 10, log: 20 }; // journal : 20 par page côté API

/* ---------- Rôles ---------- */
// ⚠️ À comparer avec l'enum « role » du Swagger (GET /v1/admin/utilisateurs).
export const ROLES = [
  { value: "utilisateur", label: "Utilisateur", short: "Utilisateur", plural: "Utilisateurs", tone: "neutral", desc: "Peut acheter, publier des annonces et laisser des avis." },
  { value: "vendeur_pro", label: "Vendeur Pro", short: "Vendeur Pro", plural: "Vendeurs Pro", tone: "gold", desc: "Boutique personnalisée et codes promo pour ses annonces." },
  { value: "moderateur", label: "Modérateur", short: "Modérateur", plural: "Modérateurs", tone: "info", desc: "Valide ou rejette les annonces en attente de modération." },
   { value: "administrateur", label: "Administrateur", short: "Admin", plural: "Administrateurs", tone: "primary", desc: "Accès complet au back-office." },
];
export const ROLE_VALUES = ROLES.map((r) => r.value);
export const roleMeta = (value) =>
  ROLES.find((r) => r.value === value) ?? { value, label: value || "—", short: value || "—", plural: value || "—", tone: "neutral", desc: "" };

/* ---------- Promotions ---------- */
export const PROMO_STATUS = {
  active: { label: "Active", tone: "success" },
  programmee: { label: "Programmée", tone: "info" },
  terminee: { label: "Terminée", tone: "neutral" },
};

/* ---------- Catégories ---------- */
export const CATEGORY_ICONS = [
  "smartphone", "laptop_mac", "checkroom", "chair", "kitchen", "directions_car",
  "sports_soccer", "menu_book", "toys", "pets", "child_care", "build",
  "restaurant", "fitness_center", "music_note", "photo_camera", "watch", "diamond",
  "agriculture", "category",
];

/* ---------- Paramètres du site (GET/PATCH /v1/admin/parametres) ---------- */
// Libellés et aide de chaque clé ; les valeurs et types viennent du backend.
export const SETTINGS_META = {
  frais_livraison_defaut: { label: "Frais de livraison", unit: "FCFA", icon: "local_shipping", hint: "Ajoutés à chaque commande. 0 = livraison offerte." },
  frais_service_fcfa: { label: "Frais de service", unit: "FCFA", icon: "receipt_long", hint: "Montant fixe par commande." },
  commission_pourcentage: { label: "Commission ALIMMA", unit: "%", icon: "percent", hint: "Pourcentage du prix de l’article, entre 0 et 100." },
  cgu_url: { label: "Lien des CGU", icon: "description", hint: "Adresse de la page des conditions générales." },
  mentions_legales_url: { label: "Lien des mentions légales", icon: "gavel", hint: "Adresse de la page des mentions légales." },
};

/* ---------- Journal (GET /v1/admin/journal) ---------- */
// Le filtre « action » du backend porte sur une valeur exacte.
export const ACTION_META = {
  annonce_validee: { label: "Annonce validée", tone: "success", icon: "check_circle" },
  annonce_rejetee: { label: "Annonce rejetée", tone: "error", icon: "cancel" },
  annonce_masquee: { label: "Annonce masquée", tone: "warning", icon: "visibility_off" },
  avis_masque: { label: "Avis masqué", tone: "warning", icon: "rate_review" },
  signalement_classe: { label: "Signalement classé", tone: "primary", icon: "outlined_flag" },
  utilisateur_suspendu: { label: "Compte suspendu", tone: "error", icon: "block" },
  utilisateur_reactive: { label: "Compte réactivé", tone: "success", icon: "lock_open" },
  utilisateur_role_modifie: { label: "Rôle modifié", tone: "info", icon: "manage_accounts" },
  litige_tranche_acheteur: { label: "Litige : acheteur remboursé", tone: "info", icon: "gavel" },
  litige_tranche_vendeur: { label: "Litige : vendeur payé", tone: "info", icon: "gavel" },
  litige_tranche_partiel: { label: "Litige : remboursement partiel", tone: "info", icon: "gavel" },
  parametre_modifie: { label: "Paramètre modifié", tone: "gold", icon: "tune" },
  creation_administrateur: { label: "Administrateur créé", tone: "primary", icon: "admin_panel_settings" },
  promotion_administrateur: { label: "Promu administrateur", tone: "primary", icon: "admin_panel_settings" },
  reinitialisation_mdp_administrateur: { label: "Mot de passe admin réinitialisé", tone: "warning", icon: "key" },
};
export const actionMeta = (action) => ACTION_META[action] ?? { label: action || "—", tone: "primary", icon: "history" };

/* ---------- Modération des annonces ---------- */
export const LISTING_CONDITION = { neuf: "Neuf", occasion: "Occasion" };
export const SALE_TYPE = { fixe: "Prix fixe", enchere: "Enchère" };


/** Modération des annonces */
export const REJECTION_REASONS = ["Photos non conformes", "Coordonnées dans l’annonce", "Prix incohérent", "Article interdit", "Doublon d’une autre annonce"];