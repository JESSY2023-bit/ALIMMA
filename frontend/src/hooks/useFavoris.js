// Favoris partagés par toutes les cartes : une seule requête, mise à jour
// immédiate du cœur au clic (annulée si le serveur refuse).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ajouterFavori, retirerFavori, tousLesFavoris } from '../services/favoris';
import { useAuthContext } from './useAuthContext';

const CLE = ['favoris'];

/** Liste des annonces favorites (vide pour un visiteur). */
export const useFavoris = () => {
  const { isAuthenticated } = useAuthContext();
  return useQuery({ queryKey: CLE, queryFn: tousLesFavoris, enabled: isAuthenticated, staleTime: 5 * 60 * 1000 });
};

/** true si l'annonce est dans les favoris du compte connecté. */
export const useEstFavori = (annonceId) => {
  const { data } = useFavoris();
  return Boolean(data?.some((a) => String(a.id) === String(annonceId)));
};

/** Ajoute ou retire : mutate({ annonce, favori: true|false }). */
export const useBasculerFavori = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ annonce, favori }) => (favori ? ajouterFavori(annonce.id) : retirerFavori(annonce.id)),
    onMutate: async ({ annonce, favori }) => {
      await qc.cancelQueries({ queryKey: CLE });
      const avant = qc.getQueryData(CLE);
      qc.setQueryData(CLE, (liste = []) => {
        const sans = liste.filter((a) => String(a.id) !== String(annonce.id));
        return favori ? [annonce, ...sans] : sans;
      });
      return { avant };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(CLE, ctx?.avant),
    onSettled: () => qc.invalidateQueries({ queryKey: CLE }),
  });
};
