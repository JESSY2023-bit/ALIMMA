import { useQuery } from '@tanstack/react-query';
import { fetchAnnonces } from '../services/annonceService';

export const useAnnonces = (params) => {
  return useQuery({
    queryKey: ['annonces', params],
    queryFn: () => fetchAnnonces(params),
    staleTime: 1000 * 60 * 5, // Cache de 5 minutes
  });
};