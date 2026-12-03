import { z } from 'zod';

export const checkoutSchema = z.object({
  ville: z.string().min(2, "La ville est requise"),
  quartier: z.string().min(2, "Le quartier est requis"),
  repere: z.string().min(2, "Un repère est requis (ex: à côté de la pharmacie)"),
  telephone_contact: z.string().min(9, "Le numéro de téléphone est requis"),
  // On met "especes" et "main_propre" (les plus courants en français)
  mode_paiement: z.string().default('especes'), 
  operateur: z.string().optional(),
  mode_remise: z.string().default('main_propre'),
});