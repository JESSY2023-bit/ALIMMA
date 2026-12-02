// src/hooks/useAnnonceMutations.js
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createAnnonce, updateAnnonce, deleteAnnonce, togglePauseAnnonce } from '../services/annonceService';

export const useCreateAnnonce = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAnnonce,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annonces'] });
      queryClient.invalidateQueries({ queryKey: ['mes-annonces'] });
    },
  });
};

export const useUpdateAnnonce = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAnnonce,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['annonce', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['annonces'] });
    },
  });
};

export const useDeleteAnnonce = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAnnonce,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annonces'] });
    },
  });
};

export const useTogglePause = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: togglePauseAnnonce,
    onSuccess: (data, id) => {
      queryClient.invalidateQueries({ queryKey: ['annonce', id] });
      queryClient.invalidateQueries({ queryKey: ['annonces'] });
    },
  });
};