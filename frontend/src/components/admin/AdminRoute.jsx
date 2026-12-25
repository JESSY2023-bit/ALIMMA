// src/components/admin/AdminRoute.jsx — réserve /admin/* à l'équipe : administrateurs
// (tout le back-office) et modérateurs (écrans de modération seulement, via adminSeulement).
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import "../../styles/admin.css";
import { Icon, Spinner } from "../ui";
import { useAuthContext } from "../../hooks/useAuthContext";
import { BACKOFFICE_ROLES, estAdmin, roleMeta } from "../../config/admin";

/**
 * adminSeulement : la route enfant est réservée aux administrateurs ; un
 * modérateur est renvoyé vers la file des litiges.
 */
export default function AdminRoute({ adminSeulement = false }) {
  const { user, isAuthenticated, isLoading } = useAuthContext();
  const location = useLocation();

  // Chargement du profil au démarrage
  if (isLoading) {
    return <div className="adm-fullscreen" role="status"><Spinner /> Chargement…</div>;
  }

  // Non connecté → /login, avec retour vers la page demandée
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;

  // Modérateur sur un écran réservé aux administrateurs
  if (adminSeulement && !estAdmin(user?.role)) return <Navigate to="/admin/litiges" replace />;

  // Connecté mais ni administrateur ni modérateur
  if (!BACKOFFICE_ROLES.includes(user?.role)) {
    return (
      <div className="adm-fullscreen">
        <section className="adm-forbidden" aria-labelledby="adm-forbidden-title">
          <span className="adm-forbidden__icon"><Icon name="lock" size={32} /></span>
          <h1 className="t-h2" id="adm-forbidden-title">Accès réservé</h1>
          <p>Cet espace est réservé à l’équipe d’administration d’ALIMMA.</p>
          <p className="adm-muted adm-forbidden__role">Votre rôle actuel : <code>{roleMeta(user?.role).label}</code></p>
          <Link to="/" className="ui-link">Retour à l’accueil</Link>
        </section>
      </div>
    );
  }

  return <Outlet />;
}