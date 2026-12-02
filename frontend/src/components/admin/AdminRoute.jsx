// // src/components/admin/AdminRoute.jsx — réserve /admin/* aux administrateurs
// import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
// import "../../styles/admin.css";
// import { Icon, Spinner } from "../ui";
// import { useAuthContext } from "../../hooks/useAuthContext";
// import { ADMIN_ROLE, roleMeta } from "../../config/admin";

// export default function AdminRoute() {
//   const { user, isAuthenticated, isLoading } = useAuthContext();
//   const location = useLocation();

//   // Chargement du profil au démarrage
//   if (isLoading) {
//     return <div className="adm-fullscreen" role="status"><Spinner /> Chargement…</div>;
//   }

//   // Non connecté → /login, avec retour vers la page demandée
//   if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;

//   // Connecté mais pas administrateur
//   if (user?.role !== ADMIN_ROLE) {
//     return (
//       <div className="adm-fullscreen">
//         <section className="adm-forbidden" aria-labelledby="adm-forbidden-title">
//           <span className="adm-forbidden__icon"><Icon name="lock" size={32} /></span>
//           <h1 className="t-h2" id="adm-forbidden-title">Accès réservé</h1>
//           <p>Cet espace est réservé à l’équipe d’administration d’ALIMMA.</p>
//           <p className="adm-muted adm-forbidden__role">Votre rôle actuel : <code>{roleMeta(user?.role).label}</code></p>
//           <Link to="/" className="ui-link">Retour à l’accueil</Link>
//         </section>
//       </div>
//     );
//   }

//   return <Outlet />;
// }


// src/components/admin/AdminRoute.jsx — réserve /admin/* aux administrateurs
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import "../../styles/admin.css";
import { Icon, Spinner } from "../ui";
import { useAuthContext } from "../../hooks/useAuthContext";
// ✅ On importe ADMIN_ROLES (avec un S) au lieu de ADMIN_ROLE
import { ADMIN_ROLES, roleMeta } from "../../config/admin";

export default function AdminRoute() {
  const { user, isAuthenticated, isLoading } = useAuthContext();
  const location = useLocation();

  // Chargement du profil au démarrage
  if (isLoading) {
    return <div className="adm-fullscreen" role="status"><Spinner /> Chargement…</div>;
  }

  // Non connecté → /login, avec retour vers la page demandée
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;

  // Connecté mais pas administrateur
  // ✅ On utilise .includes() pour vérifier si le rôle est dans le tableau ["admin", "administrateur"]
  if (!ADMIN_ROLES.includes(user?.role)) {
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