// src/hooks/useAdmin.js — hooks React Query du back-office (ils appellent src/services/admin.js)
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as admin from "../services/admin";
import { byOrder } from "../utils/adminUtils";

/* ===================== Utilisateurs ===================== */
const USERS = ["admin", "users"];
const patchUser = (qc, id, patch) =>
  qc.setQueriesData({ queryKey: USERS }, (old) => (Array.isArray(old) ? old.map((u) => (u.id === id ? { ...u, ...patch } : u)) : old));

export const useAdminUsers = ({ q = "" } = {}) =>
  useQuery({ queryKey: [...USERS, { q }], queryFn: () => admin.fetchUsers({ q }), placeholderData: keepPreviousData });

export function useChangeRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }) => admin.updateUserRole(id, role),
    onSuccess: (updated, { id, role }) => patchUser(qc, id, updated?.role ? updated : { role }),
  });
}

export function useToggleSuspend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => admin.toggleUserSuspension(id),
    onSuccess: (updated, { id, nextActive }) => patchUser(qc, id, typeof updated?.est_actif === "boolean" ? updated : { est_actif: nextActive }),
  });
}

/* ===================== Catégories ===================== */
const CATS = ["admin", "categories"];
const PUBLIC_CATS = [["categories"]]; // cache de src/hooks/useCategories.js (site public)
export const useAdminCategories = () => useQuery({ queryKey: CATS, queryFn: admin.fetchCategories });

function useInvalidating(key, mutationFn, { also = [] } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => { [key, ...also].forEach((k) => qc.invalidateQueries({ queryKey: k })); },
  });
}
export const useCreateCategory = () => useInvalidating(CATS, (payload) => admin.createCategory(payload), { also: PUBLIC_CATS });
export const useUpdateCategory = () => useInvalidating(CATS, ({ id, ...payload }) => admin.updateCategory(id, payload), { also: PUBLIC_CATS });
export const useDeleteCategory = () => useInvalidating(CATS, (id) => admin.deleteCategory(id), { also: PUBLIC_CATS });

/** Réordonne des frères — mise à jour optimiste, retour arrière en cas d’erreur. */
export function useReorderCategories() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes) => admin.reorderCategories(changes),
    onMutate: async (changes) => {
      await qc.cancelQueries({ queryKey: CATS });
      const previous = qc.getQueryData(CATS);
      const order = new Map(changes.map((c) => [c.id, c.ordre_affichage]));
      const apply = (c) => (order.has(c.id) ? { ...c, ordre_affichage: order.get(c.id) } : c);
      qc.setQueryData(CATS, (old) => (old ? old.map((c) => ({ ...apply(c), enfants: c.enfants.map(apply).sort(byOrder) })).sort(byOrder) : old));
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(CATS, ctx.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: CATS }),
  });
}

/* ===================== Tableau de bord ===================== */
/** periode : { du, au } (AAAA-MM-JJ). Le backend garde ces chiffres 60 s en cache. */
export const useAdminDashboard = (periode) =>
  useQuery({ queryKey: ["admin", "dashboard", periode], queryFn: () => admin.fetchStatistiques(periode), placeholderData: keepPreviousData });

/* ===================== Promotions ===================== */
const PROMOS = ["admin", "promotions"];
export const useAdminPromotions = () => useQuery({ queryKey: PROMOS, queryFn: admin.fetchPromotions });
export const useCreatePromotion = () => useInvalidating(PROMOS, (payload) => admin.createPromotion(payload));
export const useEndPromotion = () => useInvalidating(PROMOS, ({ id }) => admin.endPromotion(id));
export const useDeletePromotion = () => useInvalidating(PROMOS, ({ id }) => admin.deletePromotion(id));

/* ===================== Journal des modérateurs ===================== */
export const useModerationLog = (filters) =>
  useQuery({ queryKey: ["admin", "moderation-log", filters], queryFn: () => admin.fetchJournal(filters), placeholderData: keepPreviousData, retry: false });
export const useModerators = () =>
  useQuery({ queryKey: ["admin", "moderators"], queryFn: admin.fetchModerators, staleTime: 5 * 60 * 1000, placeholderData: [] });

/* ===================== Paramètres du site ===================== */
const SETTINGS = ["admin", "settings"];
export const useAdminSettings = () => useQuery({ queryKey: SETTINGS, queryFn: admin.fetchSettings });
export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes) => admin.saveSettings(changes),
    onSuccess: (saved) => {
      qc.setQueryData(SETTINGS, saved);
      // Les frais de livraison publics (tunnel d'achat) en dépendent.
      qc.invalidateQueries({ queryKey: ["parametres-publics"] });
    },
  });
}


/* ===================== File de modération des annonces ===================== */
const QUEUE = ["admin", "moderation-queue"];
export const useModerationQueue = ({ page = 1 } = {}) =>
  useQuery({ queryKey: [...QUEUE, { page }], queryFn: () => admin.fetchModerationQueue({ page }), placeholderData: keepPreviousData });

export function useDecideListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => admin.decideListing(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUEUE });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}
