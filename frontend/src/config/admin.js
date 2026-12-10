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
export const MOCK = {
  dashboard: true,
  promotions: true,
  moderationLog: true,
  settings: true,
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
  { to: "/admin/journal", label: "Journal des modérateurs", icon: "history" },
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
  "/admin/journal": "Journal des modérateurs",
  "/admin/parametres": "Paramètres",
  "/admin/signalements": "Signalements",
  "/admin/commandes": "Commandes",
};

/* ---------- Pagination ---------- */
export const PAGE_SIZES = { users: 10, moderation: 10, log: 15 };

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

/* ---------- Tableau de bord ---------- */
export const DASHBOARD_PERIODS = [
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "12m", label: "12 mois" },
];
export const PERIOD_LABEL = { "7j": "7 derniers jours", "30j": "30 derniers jours", "12m": "12 derniers mois" };

export const ORDER_STATUS = {
  en_attente: { label: "En attente", tone: "warning", icon: "schedule" },
  confirmee: { label: "Confirmée", tone: "info", icon: "check_circle" },
  expediee: { label: "Expédiée", tone: "primary", icon: "local_shipping" },
  livree: { label: "Livrée", tone: "success", icon: "inventory" },
  annulee: { label: "Annulée", tone: "neutral", icon: "cancel" },
  litige: { label: "Litige", tone: "error", icon: "error" },
};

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

/* ---------- Paramètres du site ---------- */
export const MAX_DELIVERY_FEE = 50000; // FCFA
export const LEGAL_DOCS = [
  { id: "cgu", label: "CGU" },
  { id: "mentions", label: "Mentions légales" },
  { id: "confidentialite", label: "Confidentialité" },
];

/* ---------- Journal des modérateurs ---------- */
export const ACTION_GROUPS = [
  { id: "toutes", label: "Toutes les actions" },
  { id: "annonces", label: "Annonces" },
  { id: "comptes", label: "Comptes" },
  { id: "signalements", label: "Signalements" },
];

export const ACTION_META = {
  annonce_validee: { label: "Annonce validée", tone: "success", icon: "check_circle", group: "annonces" },
  annonce_rejetee: { label: "Annonce rejetée", tone: "error", icon: "cancel", group: "annonces" },
  annonce_retiree: { label: "Annonce retirée", tone: "warning", icon: "visibility_off", group: "annonces" },
  compte_suspendu: { label: "Compte suspendu", tone: "error", icon: "block", group: "comptes" },
  compte_reactive: { label: "Compte réactivé", tone: "primary", icon: "lock_open", group: "comptes" },
  signalement_traite: { label: "Signalement traité", tone: "success", icon: "flag", group: "signalements" },
  signalement_classe: { label: "Signalement classé", tone: "warning", icon: "outlined_flag", group: "signalements" },
};
export const actionMeta = (action) =>
  ACTION_META[action] ?? { label: action || "—", tone: "primary", icon: "history", group: "annonces" };

/* ---------- Modération des annonces ---------- */
export const LISTING_CONDITION = { neuf: "Neuf", occasion: "Occasion" };
export const SALE_TYPE = { fixe: "Prix fixe", enchere: "Enchère" };


/** Modération des annonces */
export const REJECTION_REASONS = ["Photos non conformes", "Coordonnées dans l’annonce", "Prix incohérent", "Article interdit", "Doublon d’une autre annonce"];