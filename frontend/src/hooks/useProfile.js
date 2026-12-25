// Profil de l'utilisateur connecté (D-014) et profil public d'un vendeur (D-015).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changerMotDePasse, modifierProfil, monProfil } from '../services/auth';

export const PROFILE_KEY = ['profile', 'moi'];

/** GET /v1/utilisateurs/moi — mon profil complet. */
export function useProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: monProfil });
}

/** PATCH /v1/utilisateurs/moi — { nom, email?, photo_url? } ou FormData avec « photo ». */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: modifierProfil,
    onSuccess: (profil) => queryClient.setQueryData(PROFILE_KEY, profil),
  });
}

/** PUT /v1/utilisateurs/moi/mot-de-passe — { ancien_mot_de_passe, nouveau_mot_de_passe }. */
export function useChangePassword() {
  return useMutation({ mutationFn: changerMotDePasse });
}
