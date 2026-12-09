// Hooks de l'espace vendeur : reversements et compte Mobile Money (séquestre B2).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  demanderCodeCompte, enregistrerCompteReversement, lireCompteReversement, listerReversements,
} from '../services/vendeur';

const CLE_COMPTE = ['vendeur', 'compte-reversement'];

/** Relevé paginé des reversements. */
export const useReversements = (page = 1) =>
  useQuery({
    queryKey: ['vendeur', 'reversements', page],
    queryFn: () => listerReversements(page),
    placeholderData: (precedent) => precedent,
  });

/**
 * Compte de reversement. L'API répond 404 tant qu'aucun compte n'existe :
 * on le traduit en `null` (« pas encore de compte ») plutôt qu'en erreur.
 */
export const useCompteReversement = () =>
  useQuery({
    queryKey: CLE_COMPTE,
    queryFn: async () => {
      try {
        return await lireCompteReversement();
      } catch (e) {
        if (e?.response?.status === 404) return null;
        throw e;
      }
    },
    retry: false,
  });

/** Demande le code SMS de modification du compte. */
export const useDemanderCodeCompte = () => useMutation({ mutationFn: demanderCodeCompte });

/** Enregistre le compte (code SMS obligatoire). */
export const useEnregistrerCompte = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: enregistrerCompteReversement,
    onSuccess: (compte) => qc.setQueryData(CLE_COMPTE, compte),
  });
};
