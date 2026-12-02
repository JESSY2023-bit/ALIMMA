import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchCommandes, createCommande } from '../services/commandeService';

export const useCommandes = (params) => {
  return useQuery({
    queryKey: ['commandes', params],
    queryFn: () => fetchCommandes(params),
  });
};

export const useCreateCommande = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCommande,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commandes'] });
      queryClient.invalidateQueries({ queryKey: ['panier'] });
    },
  });
};