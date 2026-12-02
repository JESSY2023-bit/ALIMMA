// // src/components/ProtectedRoute.jsx
// import { Navigate, Outlet, useLocation } from "react-router-dom";
// import { useAuthContext } from "../hooks/useAuthContext";

// /**
//  * allowedRoles (optionnel) : liste de rôles autorisés, ex. <ProtectedRoute allowedRoles={["vendeur", "admin"]} />.
//  * Sans cette liste, tout utilisateur connecté passe.
//  */
// export default function ProtectedRoute({ allowedRoles }) {
//   const { user, isAuthenticated, isLoading } = useAuthContext();
//   const location = useLocation();

//   // Pendant le bootstrap (chargement du profil), on attend
//   if (isLoading) {
//     return (
//       <div className="min-h-screen flex items-center justify-center bg-white">
//         <div className="flex flex-col items-center gap-3">
//           <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
//           <p className="text-gray-500 text-sm">Chargement...</p>
//         </div>
//       </div>
//     );
//   }

//   //  Non connecté → redirection vers /login en gardant la page voulue
//   if (!isAuthenticated) {
//     return <Navigate to="/login" state={{ from: location }} replace />;
//   }

//   // Connecté mais rôle non autorisé → accueil
//   if (allowedRoles && !allowedRoles.includes(user?.role)) {
//     return <Navigate to="/" replace />;
//   }

//   // ✅ Connecté → on affiche la page enfant
//   return <Outlet />;
// }



// src/components/ProtectedRoute.jsx
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthContext } from "../hooks/useAuthContext";
import { EmptyState } from "./ui";

/**
 * Route réservée aux utilisateurs connectés.
 * allowedRoles (facultatif) : liste de rôles autorisés, ex. <ProtectedRoute allowedRoles={["admin"]} />
 */
export default function ProtectedRoute({ allowedRoles }) {
  const { user, isAuthenticated, isLoading } = useAuthContext();
  const location = useLocation();

  // Pendant le bootstrap (chargement du profil), on attend
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-500 text-sm">Chargement...</p>
        </div>
      </div>
    );
  }

  //  Non connecté → redirection vers /login en gardant la page voulue
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // ✅ Connecté → on affiche la page enfant
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <EmptyState icon="lock" title="Accès réservé">
          Votre compte n’a pas les droits nécessaires pour ouvrir cette page.
          {user?.role ? ` (rôle détecté : ${user.role})` : ""}
        </EmptyState>
      </div>
    );
  }

  return <Outlet />;
}