import { z } from 'zod';

// Étape 1 du tunnel — adresse de livraison (D-051)
export const livraisonSchema = z.object({
  nom_complet: z.string().trim().min(2, 'Indiquez le nom de la personne qui réceptionne.'),
  telephone_contact: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.-]/g, '').replace(/^\+?237/, ''))
    .refine((v) => /^6\d{8}$/.test(v), 'Entrez un numéro camerounais à 9 chiffres (ex. 670 12 34 56).'),
  ville: z.string().trim().min(2, 'La ville est requise.'),
  quartier: z.string().trim().min(2, 'Le quartier est requis.'),
  repere: z.string().trim().min(3, 'Ajoutez un repère pour le livreur (ex. à côté de la pharmacie).'),
});
export const checkoutSchema = livraisonSchema;
