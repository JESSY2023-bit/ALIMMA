import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchMyAnnonces, deleteAnnonce, togglePauseAnnonce } from '../services/annonceService';

export const useMesAnnonces = () => {
  return useQuery({
    queryKey: ['mes-annonces'],
    queryFn: fetchMyAnnonces,
  });
};

export const useDeleteAnnonce = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAnnonce,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mes-annonces'] }),
  });
};

export const useTogglePauseAnnonce = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: togglePauseAnnonce,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mes-annonces'] }),
  });
};