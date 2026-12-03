// src/hooks/useAnnonce.js
import { useQuery } from '@tanstack/react-query';
import { fetchAnnonces, fetchAnnoncesCarte, fetchSuggestionsRecherche } from '../services/annonceService';

// Ton hook actuel (Recherche Liste)
export const useAnnonces = (params) => {
  return useQuery({
    queryKey: ['annonces', params],
    queryFn: () => fetchAnnonces(params),
    staleTime: 1000 * 60 * 5, 
    placeholderData: (prev) => prev, // Garde les anciens résultats pendant le chargement
  });
};

// Hook pour la Carte
export const useAnnoncesCarte = (params) => {
  return useQuery({
    queryKey: ['annonces', 'carte', params],
    queryFn: () => fetchAnnoncesCarte(params),
    staleTime: 1000 * 60 * 5,
    enabled: !!params?.latitude && !!params?.longitude, // Ne lance que si on a des coordonnées
  });
};

// Hook pour l'Autocomplétion (Suggestions)
export const useSuggestions = (q) => {
  return useQuery({
    queryKey: ['annonces', 'suggestions', q],
    queryFn: () => fetchSuggestionsRecherche(q),
    enabled: q?.length >= 2, // Ne cherche qu'à partir de 2 caractères
    staleTime: 1000 * 60, // Cache court pour l'autocomplétion
  });
};