


// // src/contexts/AuthContext.jsx
// import { useState, useEffect, useCallback, useMemo } from 'react';
// import { api, getAccessToken, setTokens, clearTokens } from '../services/api';
// import { AuthContext } from './AuthContextValue';

// // Mapping rôle → route d'accueil
// const ROLE_HOME = {
//   admin:   '/admin',
//   vendeur: '/vendeur',
//   client:  '/',
//   // ajoute d'autres rôles si besoin
// };

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [isLoading, setIsLoading] = useState(true);

//   useEffect(() => {
//     const bootstrap = async () => {
//       const token = getAccessToken();
//       if (!token) {
//         setIsLoading(false);
//         return;
//       }
//       try {
//         const { data } = await api.get('/utilisateurs/moi');
//         setUser(data);
//       } catch {
//         clearTokens();
//       } finally {
//         setIsLoading(false);
//       }
//     };
//     bootstrap();
//   }, []);

//   const login = useCallback((loginResponse) => {
//     setTokens(loginResponse);
//     if (loginResponse.utilisateur) setUser(loginResponse.utilisateur);
//   }, []);

//   const logout = useCallback(() => {
//     clearTokens();
//     setUser(null);
//   }, []);

//   // Route par défaut selon le rôle
//   const getDefaultRoute = useCallback(() => {
//     const role = user?.role;
//     return ROLE_HOME[role] ?? '/';
//   }, [user]);

//   const value = useMemo(
//     () => ({
//       user,
//       isAuthenticated: !!user,
//       isLoading,
//       login,
//       logout,
//       setUser,
//       getDefaultRoute,
//     }),
//     [user, isLoading, login, logout, getDefaultRoute]
//   );

//   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
// }

// src/contexts/AuthContext.jsx
import { useState, useEffect, useCallback, useMemo } from 'react';
import { api, getAccessToken, setTokens, clearTokens } from '../services/api';
import { AuthContext } from './AuthContextValue';

// ✅ On aligne les rôles sur ce que renvoie l'API
const ROLE_HOME = {
  administrateur: '/admin',
  admin:          '/admin', // sécurité au cas où
  vendeur:        '/vendeur',
  vendeur_pro:    '/vendeur',
  client:         '/',
  utilisateur:    '/',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const bootstrap = async () => {
      const token = getAccessToken();
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const { data } = await api.get('/utilisateurs/moi');
        setUser(data);
      } catch {
        clearTokens();
      } finally {
        setIsLoading(false);
      }
    };
    bootstrap();
  }, []);

  const login = useCallback((loginResponse) => {
    setTokens(loginResponse);
    if (loginResponse.utilisateur) setUser(loginResponse.utilisateur);
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  // Route par défaut selon le rôle
  const getDefaultRoute = useCallback(() => {
    const role = user?.role;
    return ROLE_HOME[role] ?? '/';
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      setUser,
      getDefaultRoute,
    }),
    [user, isLoading, login, logout, getDefaultRoute]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}