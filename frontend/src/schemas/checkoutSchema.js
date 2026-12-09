import { z } from 'zod';

// Numéro camerounais : on accepte espaces, points, tirets et l'indicatif, on garde 9 chiffres.
const telephoneCm = (message) => z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.-]/g, '').replace(/^\+?237/, ''))
  .refine((v) => /^6\d{8}$/.test(v), message);

// Étape 1 du tunnel — remise (D-051 v2) : main propre ou livraison par le vendeur,
// adresse par quartier + repère. Champs = CommandeCreateRequest d'openapi.yaml.
export const remiseSchema = z.object({
  mode_remise: z.enum(['main_propre', 'livraison_vendeur']),
  nom_complet: z.string().trim().min(2, 'Indiquez le nom de la personne qui réceptionne.'),
  telephone_contact: telephoneCm('Entrez un numéro camerounais à 9 chiffres (ex. 670 12 34 56).'),
  ville: z.string().trim().min(2, 'La ville est requise.'),
  quartier: z.string().trim().min(2, 'Le quartier est requis.'),
  repere: z.string().trim().min(3, 'Ajoutez un repère (ex. carrefour Kotto, portail bleu).').max(200, '200 caractères au maximum.'),
});

// Étape 2 — numéro Mobile Money à débiter (peut différer du compte ALIMMA).
export const numeroPaiementSchema = telephoneCm('Entrez le numéro Mobile Money à 9 chiffres (ex. 677 45 12 89).');

// Compatibilité : ancien nom du schéma d'adresse.
export const livraisonSchema = remiseSchema;
