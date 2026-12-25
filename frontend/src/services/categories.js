// src/services/categories.js — catégories pour le site public.
// GET /v1/categories : public, sans connexion ; racines + `enfants`, triées par ordre
// d'affichage (même forme que la route admin, qui reste réservée au back-office).
import { api } from './api';

export const fetchCategories = async () => {
  const { data } = await api.get('/categories');
  return data;
};
