// Profil public et avis d'un vendeur (D-015).
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { fetchAvisVendeur, fetchProfilPublic } from '../services/vendeurs';

export const useProfilPublic = (id) =>
  useQuery({
    queryKey: ['profil-public', id],
    queryFn: () => fetchProfilPublic(id),
    enabled: !!id,
    // 404 = profil pas encore visible : inutile de réessayer.
    retry: (n, err) => err?.response?.status !== 404 && n < 2,
  });

/** Avis page par page (« Voir plus d'avis » charge la suivante). */
export const useAvisVendeur = (id) =>
  useInfiniteQuery({
    queryKey: ['profil-public', id, 'avis'],
    queryFn: ({ pageParam }) => fetchAvisVendeur(id, pageParam),
    initialPageParam: 1,
    getNextPageParam: (dernier, pages) => (dernier?.next ? pages.length + 1 : undefined),
    enabled: !!id,
  });
