// // src/components/PublicOnlyRoute.jsx
// import { Navigate, Outlet } from "react-router-dom";
// import { useAuthContext } from "../hooks/useAuthContext";

// export default function PublicOnlyRoute() {
//   const { isAuthenticated, isLoading } = useAuthContext();

//   if (isLoading) return null; // ou un loader

//   // Si déjà connecté, on redirige vers l'accueil
//   if (isAuthenticated) return <Navigate to="/" replace />;

//   return <Outlet />;
// }

// src/components/PublicOnlyRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../hooks/useAuthContext";

// ✅ Mapping des rôles (identique à celui de ton AuthContext)
const ROLE_HOME = {
  administrateur: "/admin",
  admin: "/admin",
  vendeur: "/vendeur",
  vendeur_pro: "/vendeur",
  client: "/",
  utilisateur: "/",
};

export default function PublicOnlyRoute() {
  const { user, isAuthenticated, isLoading } = useAuthContext();

  if (isLoading) return null; // ou un loader

  // ✅ Si déjà connecté, on redirige vers l'espace correspondant à son rôle
  if (isAuthenticated) {
    const destination = ROLE_HOME[user?.role] || "/";
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}