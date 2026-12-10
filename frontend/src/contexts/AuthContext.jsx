// Session de l'utilisateur : profil courant, connexion, déconnexion, et
// réaction au signal « session expirée » émis par services/api.js.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAccessToken, setTokens, clearTokens, SESSION_EXPIREE } from '../services/api';
import { monProfil } from '../services/auth';
import { AuthContext } from './AuthContextValue';
import { homeForRole, ROLES } from '../config/roles';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Chargement initial seulement s'il y a un jeton à vérifier.
  const [isLoading, setIsLoading] = useState(() => Boolean(getAccessToken()));
  // Vrai après une expiration subie (et non une déconnexion volontaire) :
  // la page de connexion affiche alors le message D-113.
  const [sessionExpiree, setSessionExpiree] = useState(false);
  // Copie du profil lisible depuis l'écouteur d'événement (qui ne se réabonne pas).
  const userRef = useRef(null);
  useEffect(() => { userRef.current = user; }, [user]);

  // Au démarrage : un jeton présent ne prouve rien, on relit le profil.
  useEffect(() => {
    if (!getAccessToken()) return;
    let annule = false;
    monProfil()
      .then((profil) => { if (!annule) setUser(profil); })
      // Seul un refus explicite (401) met fin à la session. Une requête coupée
      // (rechargement de page, réseau instable) ne doit pas déconnecter.
      .catch((err) => { if (!annule && err?.response?.status === 401) clearTokens(); })
      .finally(() => { if (!annule) setIsLoading(false); });
    return () => { annule = true; };
  }, []);

  // Refresh refusé (expiré, révoqué, compte suspendu) : on oublie la session.
  useEffect(() => {
    const surExpiration = () => {
      if (userRef.current) setSessionExpiree(true);
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIREE, surExpiration);
    return () => window.removeEventListener(SESSION_EXPIREE, surExpiration);
  }, []);

  /** Enregistre la session après /auth/login (ou après une vérification OTP suivie d'un login). */
  const login = useCallback((loginResponse) => {
    setTokens(loginResponse);
    setSessionExpiree(false);
    if (loginResponse.utilisateur) setUser(loginResponse.utilisateur);
    // Le résumé « utilisateur » du login est partiel : on charge le profil complet
    // (telephone_verifie, nb_avis…) en arrière-plan.
    monProfil().then(setUser).catch(() => {});
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const getDefaultRoute = useCallback(() => homeForRole(user?.role), [user]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionExpiree,
      // Modérateurs et administrateurs arbitrent les litiges : ils ne peuvent pas acheter.
      peutAcheter: !user || ![ROLES.MODERATEUR, ROLES.ADMINISTRATEUR].includes(user.role),
      login,
      logout,
      setUser,
      getDefaultRoute,
      oublierExpiration: () => setSessionExpiree(false),
    }),
    [user, isLoading, sessionExpiree, login, logout, getDefaultRoute],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
