// src/services/admin.js — appels API du back-office
//  • RÉEL (documenté dans le Swagger) : utilisateurs, catégories, file de modération.
//  • DÉMO (pas d'endpoint dans l'API) : tableau de bord, promotions, journal, paramètres
//    → pilotés par les flags MOCK de src/config/admin.js. Quand le backend les expose, passez le flag
//    à false et vérifiez les chemins/formes ci-dessous (ENDPOINTS).
import { api } from "./api";
import { MOCK, PAGE_SIZES } from "../config/admin";
import * as mock from "./adminMock";
import { adminCategoriesSchema, adminCategoryRootSchema, adminUserSchema, adminUsersSchema, moderationListingsSchema, parseOr } from "../schemas/adminApiSchema";

// ⚠️ Chemins SUPPOSÉS (absents du Swagger) — à confirmer avec le backend.
export const ENDPOINTS = {
  dashboard: "/admin/tableau-de-bord",
  promotions: "/admin/promotions",
  moderationLog: "/admin/journal-moderation",
  moderators: "/admin/moderateurs",
  settings: "/admin/parametres",
};

/** L'API renvoie tantôt un tableau, tantôt { data: [...] } : on accepte les deux. */
const asList = (body) => (Array.isArray(body) ? body : body?.data ?? []);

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

/* ===================== Tableau de bord ===================== */
export async function fetchDashboard(period = "30j") {
  if (MOCK.dashboard) return mock.dashboard(period);
  const { data } = await api.get(ENDPOINTS.dashboard, { params: { periode: period } });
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

/* ===================== Journal des modérateurs ===================== */
export async function fetchModerationLog(filters) {
  if (MOCK.moderationLog) return mock.moderationLog(filters, PAGE_SIZES.log);
  const { moderator, from, to, group, page } = filters;
  const { data } = await api.get(ENDPOINTS.moderationLog, {
    params: { moderateur: moderator || undefined, du: from || undefined, au: to || undefined, groupe: group !== "toutes" ? group : undefined, page, par_page: PAGE_SIZES.log },
  });
  return data;
}
export async function fetchModerators() {
  if (MOCK.moderationLog) return mock.fetchModerators();
  const { data } = await api.get(ENDPOINTS.moderators);
  return asList(data);
}

/* ===================== Paramètres du site ===================== */
export async function fetchSettings() {
  if (MOCK.settings) return mock.fetchSettings();
  const { data } = await api.get(ENDPOINTS.settings);
  return data;
}
export async function saveSettings(payload) {
  if (MOCK.settings) return mock.saveSettings(payload);
  const { data } = await api.put(ENDPOINTS.settings, payload);
  return data;
}
