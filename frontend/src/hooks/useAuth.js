// Hooks d'authentification : chaque mutation enveloppe une fonction de services/auth.js.
import { useMutation } from '@tanstack/react-query';
import { clearTokens, getRefreshToken } from '../services/api';
import { connecter, deconnecter, inscrire, renvoyerOtp, verifierOtp } from '../services/auth';

/** Connexion : mutate({ identifiant, password }). */
export const useLogin = () => useMutation({ mutationFn: connecter });

/** Inscription : mutate({ nom, telephone, email?, password, code_parrainage_utilise? }). */
export const useRegister = () => useMutation({ mutationFn: inscrire });

/** Vérification du téléphone : mutate({ telephone, code }). */
export const useVerifyOtp = () => useMutation({ mutationFn: verifierOtp });

/** Nouvel envoi du code SMS : mutate(telephone). */
export const useResendOtp = () => useMutation({ mutationFn: renvoyerOtp });

/**
 * Déconnexion : le refresh token est révoqué côté serveur, puis les jetons
 * locaux sont effacés même si le serveur ne répond pas.
 */
export const useLogout = () =>
  useMutation({
    mutationFn: async () => {
      const refresh = getRefreshToken();
      if (!refresh) return;
      try {
        await deconnecter(refresh);
      } catch (err) {
        console.warn('Déconnexion serveur impossible, nettoyage local quand même.', err?.message);
      }
    },
    onSettled: () => clearTokens(),
  });
