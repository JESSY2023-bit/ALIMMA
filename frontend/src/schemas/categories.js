// src/schemas/categories.js
import { z } from 'zod';

export const categorySchema = z.object({
  id: z.number(),
  nom: z.string(),
  slug: z.string(),
  parent_id: z.number().nullable().optional(),
  icone_url: z.string().nullable().optional(),
  ordre_affichage: z.number().optional(),
  enfants: z.array(z.any()).optional(), // Les sous-catégories
});

export const categoriesListSchema = z.array(categorySchema);