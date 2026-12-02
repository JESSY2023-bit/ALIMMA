

// import { z } from 'zod';

// export const annonceSchema = z.object({
//   id: z.number(),
//   vendeur_id: z.number(),
//   categorie_id: z.number(),
//   titre: z.string(),
//   description: z.string(),
//   prix: z.number(),
//   type_vente: z.enum(['fixe', 'enchere']),
//   etat: z.enum(['neuf', 'occasion']),
//   ville: z.string(),
//   quartier: z.string().nullable().optional(),
//   latitude: z.number().nullable().optional(),
//   longitude: z.number().nullable().optional(),
//   localisation: z.any().nullable().optional(),
//   statut: z.string(),
//   nb_vues: z.number(),
//   date_publication: z.string(),
//   date_expiration: z.string().nullable().optional(),
//   images: z.array(z.string()).default([]),
//   vendeur_nom: z.string(),
//   vendeur_note_moyenne: z.number(),
// });

// // ✨ Nouveau schéma pour le détail d'une annonce (avec catégorie et vendeur)
// export const annonceDetailSchema = annonceSchema.extend({
//   categorie: z.object({
//     id: z.number(),
//     nom: z.string(),
//     slug: z.string(),
//     parent_id: z.number().nullable().optional(),
//     icone_url: z.string().nullable().optional(),
//     ordre_affichage: z.number().optional(),
//   }).nullable().optional(),
//   vendeur: z.object({
//     id: z.number(),
//     nom: z.string(),
//     photo_url: z.string().nullable().optional(),
//     note_moyenne: z.number(),
//     nb_avis: z.number(),
//   }).nullable().optional(),
// });

// // Schéma pour les questions/réponses publiques (si l'API les fournit plus tard)
// export const questionSchema = z.object({
//   id: z.number(),
//   auteur_nom: z.string(),
//   contenu: z.string(),
//   date: z.string(),
//   reponse: z.string().nullable().optional(),
// });

// // Wrapper pour la liste (Home)
// export const annoncesResponseSchema = z.object({
//   data: z.array(annonceSchema),
//   pagination: z.object({
//     page: z.number(),
//     par_page: z.number(),
//     total: z.number(),
//     total_pages: z.number(),
//   }),
// });


import { z } from 'zod';

// --- Schéma de base ---
export const annonceSchema = z.object({
  id: z.number(),
  vendeur_id: z.number(),
  categorie_id: z.number(),
  titre: z.string(),
  description: z.string(),
  prix: z.number(),
  type_vente: z.enum(['fixe', 'enchere']),
  etat: z.enum(['neuf', 'occasion']),
  ville: z.string(),
  quartier: z.string().nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  localisation: z.any().nullable().optional(),
  statut: z.string(),
  nb_vues: z.number(),
  date_publication: z.string(),
  date_expiration: z.string().nullable().optional(),
  images: z.array(z.string()).default([]),
  vendeur_nom: z.string(),
  vendeur_note_moyenne: z.number(),
});

// --- Schéma détaillé (avec relations) ---
export const annonceDetailSchema = annonceSchema.extend({
  categorie: z.object({
    id: z.number(),
    nom: z.string(),
    slug: z.string(),
    parent_id: z.number().nullable().optional(),
    icone_url: z.string().nullable().optional(),
    ordre_affichage: z.number().optional(),
  }).nullable().optional(),
  vendeur: z.object({
    id: z.number(),
    nom: z.string(),
    photo_url: z.string().nullable().optional(),
    note_moyenne: z.number(),
    nb_avis: z.number(),
  }).nullable().optional(),
});
// src/schemas/annonceSchema.js
export const createAnnonceSchema = z.object({
  titre: z.string().min(3, "Le titre doit contenir au moins 3 caractères"),
  description: z.string().min(10, "La description doit contenir au moins 10 caractères"),
  prix: z.number({ invalid_type_error: "Le prix est requis" }).positive("Le prix doit être supérieur à 0"),
  categorie_id: z.number({ invalid_type_error: "La catégorie est requise" }).min(1, "Sélectionnez une catégorie"),
  ville: z.string().min(2, "La ville est requise"),
  quartier: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  etat: z.enum(['neuf', 'occasion']).default('occasion'),
  type_vente: z.enum(['fixe', 'enchere']).default('fixe'),
  
});
// --- Schéma de mise à jour (PATCH /annonces/:id) ---
// Tout est optionnel pour le PATCH
export const updateAnnonceSchema = createAnnonceSchema.partial().extend({
  images_ajoutees: z.any().optional(),
  images_supprimees: z.array(z.number()).optional(),
});

// --- Wrapper pour la liste ---
export const annoncesResponseSchema = z.object({
  data: z.array(annonceSchema),
  pagination: z.object({
    page: z.number(),
    par_page: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});