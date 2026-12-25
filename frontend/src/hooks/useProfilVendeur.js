// Profil public, annonces, avis et suivi d'un vendeur (D-015).
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAnnoncesVendeur, fetchProfilPublic, nePlusSuivreVendeur, suivreVendeur } from '../services/vendeurs';
import { avisVendeur } from '../services/social';
import { useAuthContext } from './useAuthContext';

/** `est_suivi` dépend du compte connecté : il fait partie de la clé. */
const cleProfil = (id, userId) => ['profil-public', String(id), userId ?? 'anonyme'];

export const useProfilPublic = (id) => {
  const { user } = useAuthContext();
  return useQuery({
    queryKey: cleProfil(id, user?.id),
    queryFn: () => fetchProfilPublic(id),
    enabled: !!id,
    // 404 = profil pas encore visible : inutile de réessayer.
    retry: (n, err) => err?.response?.status !== 404 && n < 2,
  });
};

/** Annonces actives du vendeur, page par page (« Voir plus d'annonces »). */
export const useAnnoncesVendeur = (id, enabled = true) =>
  useInfiniteQuery({
    queryKey: ['profil-public', String(id), 'annonces'],
    queryFn: ({ pageParam }) => fetchAnnoncesVendeur(id, pageParam),
    initialPageParam: 1,
    getNextPageParam: (d) => (d?.pagination && d.pagination.page < d.pagination.total_pages ? d.pagination.page + 1 : undefined),
    enabled: !!id && enabled,
  });

/** Avis page par page (« Voir plus d'avis » charge la suivante). */
export const useAvisProfil = (id) =>
  useInfiniteQuery({
    queryKey: ['profil-public', String(id), 'avis'],
    queryFn: ({ pageParam }) => avisVendeur(id, pageParam),
    initialPageParam: 1,
    getNextPageParam: (dernier, pages) => (dernier?.next ? pages.length + 1 : undefined),
    enabled: !!id,
  });

/** Suivre / ne plus suivre : bouton et compteur mis à jour tout de suite, remis en place si le serveur refuse. */
export const useSuivreVendeur = (id) => {
  const qc = useQueryClient();
  const { user } = useAuthContext();
  const cle = cleProfil(id, user?.id);
  return useMutation({
    mutationFn: (suivre) => (suivre ? suivreVendeur(id) : nePlusSuivreVendeur(id)),
    onMutate: async (suivre) => {
      await qc.cancelQueries({ queryKey: cle });
      const avant = qc.getQueryData(cle);
      if (avant) {
        const ecart = suivre === avant.est_suivi ? 0 : suivre ? 1 : -1;
        qc.setQueryData(cle, { ...avant, est_suivi: suivre, nb_abonnes: Math.max(0, (avant.nb_abonnes ?? 0) + ecart) });
      }
      return { avant };
    },
    onError: (_e, _s, ctx) => { if (ctx?.avant) qc.setQueryData(cle, ctx.avant); },
    onSettled: () => qc.invalidateQueries({ queryKey: cle }),
  });
};
