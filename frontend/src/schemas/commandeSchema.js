import { z } from 'zod';
import { annonceSchema } from './annonceSchema'; // On réutilise le schéma de base

// --- PANIER ---
export const panierItemSchema = z.object({
  annonce: annonceSchema,
  quantite: z.number(),
  prix_unitaire: z.number(),
  total_ligne: z.number(),
});

export const panierResponseSchema = z.object({
  articles: z.array(panierItemSchema),
  sous_total: z.number(),
  frais_livraison: z.number(),
  total: z.number(),
  message: z.string().optional(),
});

// --- COMMANDES ---
export const commandeSchema = z.object({
  id: z.number(),
  acheteur_id: z.number(),
  annonce_id: z.number(),
  vendeur_id: z.number(),
  montant_produit: z.number(),
  montant_reduction: z.number(),
  code_promo: z.string().nullable().optional(),
  frais_livraison: z.number(),
  montant_total: z.number(),
  mode_paiement: z.string(),
  statut: z.string(),
  mode_remise: z.string(),
  ville: z.string(),
  quartier: z.string().nullable().optional(),
  repere: z.string().nullable().optional(),
  latitude: z.string().nullable().optional(),
  longitude: z.string().nullable().optional(),
  telephone_contact: z.string(),
  created_at: z.string(),
  historique: z.array(z.any()).optional(),
  message: z.string().optional(),
});

// --- PASSER UNE COMMANDE (POST /commandes) ---
export const createCommandeSchema = z.object({
  annonce_id: z.number(),
  mode_paiement: z.string().default('mobile_money'),
  operateur: z.string().optional(), // ex: mtn, orange
  mode_remise: z.string().default('main_propre'), // main_propre ou livraison
  ville: z.string().min(2, "La ville est requise"),
  quartier: z.string().optional(),
  repere: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  telephone_contact: z.string().min(9, "Le numéro de téléphone est requis"),
  code_promo: z.string().optional(),
});