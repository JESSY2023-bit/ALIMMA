// // src/contexts/AuthContext.jsx
// import { useState, useEffect, useCallback } from 'react';
// import { api, getAccessToken, setTokens, clearTokens } from '../services/api';
// import { AuthContext } from './AuthContextValue';

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [isLoading, setIsLoading] = useState(true);

//   // Au démarrage : si on a un token, on essaie de charger le profil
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

//   // Appelé après un login / verify-otp réussi
//   const login = useCallback((loginResponse) => {
//     setTokens(loginResponse);
//     if (loginResponse.utilisateur) setUser(loginResponse.utilisateur);
//   }, []);

//   // Appelé après un logout
//   const logout = useCallback(() => {
//     clearTokens();
//     setUser(null);
//   }, []);

//   return (
//     <AuthContext.Provider
//       value={{
//         user,
//         isAuthenticated: !!user,
//         isLoading,
//         login,
//         logout,
//         setUser,
//       }}
//     >
//       {children}
//     </AuthContext.Provider>
//   );
// }



// src/contexts/AuthContext.jsx
import { useState, useEffect, useCallback, useMemo } from 'react';
import { api, getAccessToken, setTokens, clearTokens } from '../services/api';
import { AuthContext } from './AuthContextValue';

// Mapping rôle → route d'accueil
const ROLE_HOME = {
  admin:   '/admin',
  vendeur: '/vendeur',
  client:  '/',
  // ajoute d'autres rôles si besoin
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