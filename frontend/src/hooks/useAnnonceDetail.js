import { useQuery } from '@tanstack/react-query';
import { fetchAnnonceById, fetchSimilarAnnonces } from '../services/annonceService';

export const useAnnonceDetail = (id) => {
  return useQuery({
    queryKey: ['annonce', id],
    queryFn: () => fetchAnnonceById(id),
    enabled: !!id,
  });
};

export const useSimilarAnnonces = (categorieId, excludeId) => {
  return useQuery({
    queryKey: ['annonces-similaires', categorieId, excludeId],
    queryFn: () => fetchSimilarAnnonces(categorieId, excludeId),
    enabled: !!categorieId && !!excludeId,
  });
};