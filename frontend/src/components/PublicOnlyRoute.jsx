import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../hooks/useAuthContext";
import { homeForRole } from "../config/roles";

// ✅ Mapping des rôles (identique à celui de ton AuthContext)

export default function PublicOnlyRoute() {
  const { user, isAuthenticated, isLoading } = useAuthContext();

  if (isLoading) return null; // ou un loader

  // ✅ Si déjà connecté, on redirige vers l'espace correspondant à son rôle
  if (isAuthenticated) {
    const destination = homeForRole(user?.role);
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}