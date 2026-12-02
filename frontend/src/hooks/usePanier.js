import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchPanier, addToPanier, updatePanierQuantity, removeFromPanier, clearPanier } from '../services/commandeService';

export const usePanier = () => {
  return useQuery({
    queryKey: ['panier'],
    queryFn: fetchPanier,
  });
};

export const useAddToPanier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addToPanier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panier'] }),
  });
};

export const useUpdateQuantity = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePanierQuantity,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panier'] }),
  });
};

export const useRemoveFromPanier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeFromPanier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panier'] }),
  });
};

export const useClearPanier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearPanier,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panier'] }),
  });
};