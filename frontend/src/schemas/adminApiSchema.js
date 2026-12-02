// src/schemas/adminApiSchema.js — forme des RÉPONSES de l'API admin (zod)
// On valide en douceur : si le serveur renvoie une forme inattendue, on garde la donnée brute
// (avec un avertissement en développement) plutôt que de casser la page.
import { z } from "zod";

export function parseOr(schema, data, label = "") {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  if (import.meta.env?.DEV) console.warn(`[admin] Réponse API inattendue${label ? ` (${label})` : ""}`, result.error.issues);
  return data;
}

/* ---------- Utilisateurs ---------- */
export const adminUserSchema = z.object({
  id: z.number(),
  nom: z.string(),
  email: z.string().nullable().optional(),
  telephone: z.string().nullable().optional(),
  role: z.string(),
  est_actif: z.boolean().optional(),
  date_inscription: z.string().nullable().optional(),
}).passthrough();
export const adminUsersSchema = z.array(adminUserSchema);

/* ---------- Catégories ---------- */
export const adminCategorySchema = z.object({
  id: z.number(),
  nom: z.string(),
  slug: z.string().optional(),
  parent_id: z.number().nullable().optional(),
  icone_url: z.string().nullable().optional(),
  ordre_affichage: z.number().nullable().optional(),
  nb_annonces: z.number().optional(),
}).passthrough();
export const adminCategoryRootSchema = adminCategorySchema.extend({ enfants: z.array(adminCategorySchema).default([]) });
export const adminCategoriesSchema = z.array(adminCategoryRootSchema);

/* ---------- Annonces à modérer ---------- */
export const moderationListingSchema = z.object({
  id: z.number(),
  titre: z.string(),
  description: z.string().nullable().optional(),
  prix: z.union([z.string(), z.number()]).nullable().optional(),
  type_vente: z.string().nullable().optional(),
  etat: z.string().nullable().optional(),
  ville: z.string().nullable().optional(),
  quartier: z.string().nullable().optional(),
  statut: z.string().nullable().optional(),
  images: z.array(z.string()).nullable().optional(),
  vendeur_id: z.number().nullable().optional(),
  vendeur_nom: z.string().nullable().optional(),
  categorie_id: z.number().nullable().optional(),
  date_publication: z.string().nullable().optional(),
}).passthrough();
export const moderationListingsSchema = z.array(moderationListingSchema);
