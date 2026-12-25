// Hooks des avis et des signalements (B5).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { avisVendeur, fileSignalements, laisserAvis, signaler, traiterSignalement } from '../services/social';

/** Avis reçus par un vendeur (liste paginée). */
export const useAvisVendeur = (vendeurId, page = 1) =>
  useQuery({
    queryKey: ['avis', String(vendeurId), page],
    queryFn: () => avisVendeur(vendeurId, page),
    enabled: Boolean(vendeurId),
  });

/** Laisse un avis sur une commande terminée ; la note du vendeur est recalculée côté serveur. */
export const useLaisserAvis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: laisserAvis,
    onSuccess: (avis) => {
      qc.invalidateQueries({ queryKey: ['avis', String(avis?.vendeur_id)] });
      // Profil public du vendeur (note moyenne et liste des avis, D-015).
      qc.invalidateQueries({ queryKey: ['profil-public', String(avis?.vendeur_id)] });
      qc.invalidateQueries({ queryKey: ['commande'] });
    },
  });
};

/** Signale une annonce, un compte ou un avis. */
export const useSignaler = () => useMutation({ mutationFn: signaler });

/** Modération : file des signalements. */
export const useFileSignalements = (filtres = {}) =>
  useQuery({ queryKey: ['signalements', filtres], queryFn: () => fileSignalements(filtres) });

/** Modération : traite un signalement (masquer, suspendre, classer). */
export const useTraiterSignalement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: traiterSignalement,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signalements'] }),
  });
};
