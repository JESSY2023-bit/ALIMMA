// Hooks des commandes (achat direct) et de leur paiement Mobile Money.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  accepterCommande, annulerCommande, confirmerReception, creerCommande,
  expedierCommande, lireCommande, listerCommandes, refuserCommande, remettreCommande,
} from '../services/commandeService';
import { payerCommande, simulerPaiement, statutPaiement } from '../services/paiements';

export const CLE_COMMANDES = ['commandes'];
const cleCommande = (id) => ['commande', String(id)];
const clePaiement = (id) => ['paiement', String(id)];

/** Liste de mes achats (role « acheteur ») ou de mes ventes (role « vendeur »). */
export const useCommandes = ({ role = 'acheteur', statut } = {}) =>
  useQuery({
    queryKey: [...CLE_COMMANDES, role, statut ?? ''],
    queryFn: () => listerCommandes({ role, statut }),
  });

/** Détail d'une commande, avec son historique de statuts. */
export const useCommande = (id, options = {}) =>
  useQuery({
    queryKey: cleCommande(id),
    queryFn: () => lireCommande(id),
    enabled: Boolean(id),
    ...options,
  });

/** Crée la commande ; la liste « mes commandes » est rafraîchie ensuite. */
export const useCreerCommande = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: creerCommande,
    onSuccess: (commande) => {
      qc.setQueryData(cleCommande(commande.id), commande);
      qc.invalidateQueries({ queryKey: CLE_COMMANDES });
    },
  });
};

// Table action → appel d'API. Chaque route renvoie la commande à jour.
const ACTIONS = {
  accepter: (id) => accepterCommande(id),
  refuser: (id, { motif }) => refuserCommande({ id, motif }),
  annuler: (id) => annulerCommande(id),
  expedier: (id) => expedierCommande(id),
  remettre: (id, { code_remise }) => remettreCommande({ id, code_remise }),
  'confirmer-reception': (id) => confirmerReception(id),
};

/**
 * Action sur une commande : mutate({ action: 'accepter' | 'refuser' | …, motif? }).
 * La réponse (commande à jour) remplace directement le cache du détail.
 */
export const useActionCommande = (id) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...params }) => ACTIONS[action](id, params),
    onSuccess: (commande) => {
      qc.setQueryData(cleCommande(id), commande);
      qc.invalidateQueries({ queryKey: CLE_COMMANDES });
      qc.invalidateQueries({ queryKey: ['annonces'] });
    },
  });
};

/**
 * Statut du paiement. Pendant l'attente de validation, on interroge l'API
 * toutes les 5 s (rythme demandé par le contrat) ; on s'arrête dès que le
 * paiement est payé, remboursé, ou que la dernière tentative a échoué.
 */
export const useStatutPaiement = (id, { actif = true } = {}) =>
  useQuery({
    queryKey: clePaiement(id),
    queryFn: () => statutPaiement(id),
    enabled: Boolean(id) && actif,
    refetchInterval: (query) => (query.state.data?.statut === 'en_attente' && query.state.data?.reference ? 5000 : false),
    refetchIntervalInBackground: true,
  });

/** Lance (ou relance) la demande de paiement sur le téléphone. */
export const usePayerCommande = (id) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ telephone, operateur }) => payerCommande({ id, telephone, operateur }),
    onSuccess: (statut) => qc.setQueryData(clePaiement(id), statut),
  });
};

/** [Dev / démo] Simule la réponse de l'opérateur pour la dernière tentative. */
export const useSimulerPaiement = (id) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: simulerPaiement,
    onSuccess: (statut) => {
      qc.setQueryData(clePaiement(id), statut);
      qc.invalidateQueries({ queryKey: cleCommande(id) });
    },
  });
};
