// src/services/admin.js — appels API du back-office
//  • RÉEL : utilisateurs, catégories, file de modération, statistiques, paramètres et
//    journal (D2, docs/openapi.yaml de backend-update).
//  • DÉMO : promotions (la liste n'a pas de route) → flag MOCK.promotions de src/config/admin.js.
import { api } from "./api";
import { MOCK, PAGE_SIZES } from "../config/admin";
import * as mock from "./adminMock";
import { adminCategoriesSchema, adminCategoryRootSchema, adminUserSchema, adminUsersSchema, moderationListingsSchema, parseOr } from "../schemas/adminApiSchema";

export const ENDPOINTS = {
  statistiques: "/admin/statistiques",
  promotions: "/admin/promotions",
  journal: "/admin/journal",
  settings: "/admin/parametres",
};

/** L'API renvoie un tableau, { data: [...] } ou une page { count, results } : on accepte les trois. */
const asList = (body) => (Array.isArray(body) ? body : body?.results ?? body?.data ?? []);

/* ===================== Utilisateurs (GET /v1/admin/utilisateurs) ===================== */
export async function fetchUsers({ q = "", role } = {}) {
  const { data } = await api.get("/admin/utilisateurs", { params: { q: q || undefined, role: role || undefined } });
  return parseOr(adminUsersSchema, asList(data), "utilisateurs");
}

/** PATCH /v1/admin/utilisateurs/{id}/role — { role } */
export async function updateUserRole(id, role) {
  const { data } = await api.patch(`/admin/utilisateurs/${id}/role`, { role });
  return parseOr(adminUserSchema, data, "role");
}

/** POST /v1/admin/utilisateurs/{id}/suspendre — inverse est_actif (suspension ⇄ réactivation). */
export async function toggleUserSuspension(id) {
  const { data } = await api.post(`/admin/utilisateurs/${id}/suspendre`, {});
  return parseOr(adminUserSchema, data, "suspendre");
}

/* ===================== Catégories (/v1/admin/categories) ===================== */
export async function fetchCategories() {
  const { data } = await api.get("/admin/categories");
  const roots = parseOr(adminCategoriesSchema, asList(data), "categories");
  // Garde-fou : les pages supposent que « enfants » est toujours un tableau.
  return roots.map((c) => ({ ...c, enfants: c.enfants ?? [] }));
}

export async function createCategory(payload) {
  const { data } = await api.post("/admin/categories", payload);
  return parseOr(adminCategoryRootSchema, data, "categorie");
}

export async function updateCategory(id, payload) {
  const { data } = await api.patch(`/admin/categories/${id}`, payload);
  return parseOr(adminCategoryRootSchema, data, "categorie");
}

export async function deleteCategory(id) {
  await api.delete(`/admin/categories/${id}`); // 204 ; 409 si la catégorie n'est pas vide
}

/** Réordonne : un PATCH { ordre_affichage } par catégorie dont la position change. */
export async function reorderCategories(changes) {
  await Promise.all(changes.map((c) => api.patch(`/admin/categories/${c.id}`, { ordre_affichage: c.ordre_affichage })));
}

/* ===================== Modération des annonces (/v1/moderation/annonces) ===================== */
/**
 * GET /v1/moderation/annonces — annonces en attente.
 * Retourne { items, pagination } : si le serveur pagine (format public { data, pagination }) on le suit,
 * sinon la liste complète est découpée côté client.
 */
export async function fetchModerationQueue({ page = 1 } = {}) {
  const perPage = PAGE_SIZES.moderation;
  const { data } = await api.get("/moderation/annonces", { params: { page, par_page: perPage } });
  const list = parseOr(moderationListingsSchema, asList(data), "moderation");
  if (data?.pagination) return { items: list, pagination: data.pagination };
  const total = list.length;
  return {
    items: list.slice((page - 1) * perPage, page * perPage),
    pagination: { page, par_page: perPage, total, total_pages: Math.max(1, Math.ceil(total / perPage)) },
  };
}

/**
 * POST /v1/moderation/annonces/{id}/decision
 * ⚠️ Corps SUPPOSÉ : { decision: "valider" | "rejeter", motif? } — à confirmer dans le Swagger.
 */
export async function decideListing(id, payload) {
  const { data } = await api.post(`/moderation/annonces/${id}/decision`, payload);
  return data;
}

/* ===================== Tableau de bord (D2) ===================== */
/** GET /v1/admin/statistiques?du=&au= (dates AAAA-MM-JJ, bornes incluses). */
export async function fetchStatistiques({ du, au } = {}) {
  const { data } = await api.get(ENDPOINTS.statistiques, { params: { du: du || undefined, au: au || undefined } });
  return data;
}

/* ===================== Promotions globales ===================== */
export async function fetchPromotions() {
  if (MOCK.promotions) return mock.fetchPromotions();
  const { data } = await api.get(ENDPOINTS.promotions);
  return asList(data);
}
export async function createPromotion(payload) {
  if (MOCK.promotions) return mock.createPromotion(payload);
  const { data } = await api.post(ENDPOINTS.promotions, payload);
  return data;
}
export async function endPromotion(id) {
  if (MOCK.promotions) return mock.endPromotion(id);
  const { data } = await api.post(`${ENDPOINTS.promotions}/${id}/terminer`, {});
  return data;
}
export async function deletePromotion(id) {
  if (MOCK.promotions) return mock.deletePromotion(id);
  await api.delete(`${ENDPOINTS.promotions}/${id}`);
  return null;
}

/* ===================== Journal (D2) ===================== */
/**
 * GET /v1/admin/journal (ou /v1/admin/moderateurs/{id}/journal pour un seul modérateur),
 * filtres action / du / au, paginé : { count, next, previous, results }.
 */
export async function fetchJournal({ moderator, from, to, action, page = 1 } = {}) {
  const url = moderator ? `/admin/moderateurs/${moderator}/journal` : ENDPOINTS.journal;
  const { data } = await api.get(url, {
    params: { action: action || undefined, du: from || undefined, au: to || undefined, page },
  });
  return data;
}

/** Comptes modérateurs et administrateurs, pour le filtre du journal. */
export async function fetchModerators() {
  const [moderateurs, admins] = await Promise.all([fetchUsers({ role: "moderateur" }), fetchUsers({ role: "administrateur" })]);
  return [...moderateurs, ...admins].map((u) => ({ id: u.id, nom: u.nom, role: u.role, actif: u.est_actif !== false }));
}

/* ===================== Paramètres du site (D2) ===================== */
/** GET : [{ cle, valeur (null = valeur par défaut), type: entier|decimal|texte, description }]. */
export async function fetchSettings() {
  const { data } = await api.get(ENDPOINTS.settings);
  return data;
}
/** PATCH { cle: valeur } : tout ou rien (422 avec details[cle]) ; renvoie la liste à jour. */
export async function saveSettings(changes) {
  const { data } = await api.patch(ENDPOINTS.settings, changes);
  return data;
}
