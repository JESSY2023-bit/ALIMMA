// Routes réservées aux visiteurs (connexion, inscription). Un utilisateur
// connecté est renvoyé vers la page qu'il voulait ouvrir (state.from, posé
// par ProtectedRoute ou le panneau d'achat), sinon vers l'accueil de son rôle.
// Sans cela, la connexion ramenait toujours à l'accueil.
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthContext } from "../hooks/useAuthContext";
import { homeForRole } from "../config/roles";

export default function PublicOnlyRoute() {
  const { user, isAuthenticated, isLoading } = useAuthContext();
  const location = useLocation();

  if (isLoading) return null;

  if (isAuthenticated) {
    const from = location.state?.from?.pathname;
    const destination = from && !["/login", "/register"].includes(from)
      ? `${from}${location.state.from.search ?? ""}`
      : homeForRole(user?.role);
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
