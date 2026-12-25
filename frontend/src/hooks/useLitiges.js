// Hooks des litiges : côté acheteur / vendeur et côté modération.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fileLitiges, lireLitige, mesLitiges, ouvrirLitige, repondreLitige, trancherLitige,
} from '../services/litiges';
import { CLE_COMMANDES } from './useCommandes';

/** Mes litiges (acheteur ou vendeur). */
export const useMesLitiges = (options = {}) =>
  useQuery({ queryKey: ['litiges', 'miens'], queryFn: mesLitiges, ...options });

/** Dossier d'un litige (404 pour les tiers). */
export const useLitige = (id) =>
  useQuery({ queryKey: ['litige', String(id)], queryFn: () => lireLitige(id), enabled: Boolean(id) });

/** Rafraîchit tout ce qui dépend d'un litige : listes, dossier et commande liée. */
function rafraichir(qc, litige) {
  qc.invalidateQueries({ queryKey: ['litiges'] });
  qc.invalidateQueries({ queryKey: CLE_COMMANDES });
  if (litige?.id) qc.setQueryData(['litige', String(litige.id)], litige);
  if (litige?.commande_id) qc.invalidateQueries({ queryKey: ['commande', String(litige.commande_id)] });
}

/** Acheteur : ouvre un litige (multipart avec photos). */
export const useOuvrirLitige = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ouvrirLitige, onSuccess: (l) => rafraichir(qc, l) });
};

/** Vendeur : répond au litige (une seule fois). */
export const useRepondreLitige = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: repondreLitige, onSuccess: (l) => rafraichir(qc, l) });
};

/** Modération : file des litiges à arbitrer. */
export const useFileLitiges = (statut = 'ouverts') =>
  useQuery({ queryKey: ['litiges', 'moderation', statut], queryFn: () => fileLitiges(statut) });

/** Modération : décision sur un litige. */
export const useTrancherLitige = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: trancherLitige, onSuccess: (l) => rafraichir(qc, l) });
};
