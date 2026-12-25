// Mot de passe oublié en trois étapes (D-013) : code SMS → vérification → nouveau mot de passe.
import { useMutation } from '@tanstack/react-query';
import { demanderReinitialisation, reinitialiserMotDePasse, verifierCodeReinitialisation } from '../services/auth';

/** Étape 1 : envoie un code SMS au numéro. mutate(telephone). */
export const useForgotPassword = () => useMutation({ mutationFn: demanderReinitialisation });

/** Étape 2 : vérifie le code. mutate({ telephone, code }) → { reset_token }. */
export const useVerifyResetCode = () => useMutation({ mutationFn: verifierCodeReinitialisation });

/** Étape 3 : enregistre le nouveau mot de passe. mutate({ reset_token, password }). */
export const useResetPassword = () => useMutation({ mutationFn: reinitialiserMotDePasse });
