// Paramètres publics du site (D1) : frais de livraison et délais, lus sans connexion.
import { api, corps } from './api';

/** { frais_livraison_fcfa, delai_paiement_minutes, delai_reponse_vendeur_heures, delai_confirmation_heures, delai_reponse_litige_heures } */
export const parametresPublics = () => api.get('/parametres/publics').then(corps);
