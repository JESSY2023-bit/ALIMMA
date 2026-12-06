

// // src/App.jsx
// import { lazy, Suspense } from "react";
// import { BrowserRouter, Routes, Route } from "react-router-dom";
// import MainLayout from "./components/layout/MainLayout";
// import ProtectedRoute from "./components/ProtectedRoute";
// import PublicOnlyRoute from "./components/PublicOnlyRoute";
// import { ToastProvider } from "./components/ui";
// import Home from "./pages/Home";
// import Register from "./pages/Register";
// import Login from "./pages/Login";
// import Profile from './pages/Profile';

// import AnnonceDetail from "./pages/AnnonceDetail";
// import MesAnnonces from "./pages/Mesannonce";
// import PublierAnnonce from "./pages/PublierAnnonce";
// // import VendeurDashboard from './pages/vendeur/Dashboard';
// import NotFound from "./pages/NotFound";

// // Back-office : chargé à la demande (le site public ne télécharge pas le code ni le CSS de l'admin)
// const AdminRoute = lazy(() => import("./components/admin/AdminRoute"));
// const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
// const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
// const AdminUsers = lazy(() => import("./pages/admin/Users"));
// const AdminCategories = lazy(() => import("./pages/admin/Categories"));
// const AdminModeration = lazy(() => import("./pages/admin/Moderation"));
// const AdminPromotions = lazy(() => import("./pages/admin/Promotions"));
// const AdminModerationLog = lazy(() => import("./pages/admin/ModerationLog"));
// const AdminSettings = lazy(() => import("./pages/admin/Settings"));
// const AdminPlaceholder = lazy(() => import("./pages/admin/Placeholder"));

// export default function App() {
//   return (
//     <BrowserRouter>
//       <ToastProvider>
//         <Suspense fallback={null}>
//           <Routes>
//             {/* AUTH (réservées aux non-connectés) */}
//             <Route element={<PublicOnlyRoute />}>
//               <Route path="/login" element={<Login />} />
//               <Route path="/register" element={<Register />} />
//             </Route>

//             {/* BACK-OFFICE (admin uniquement) — son propre cadre, sans navbar ni footer du site */}
//             <Route path="/admin" element={<AdminRoute />}>
//               <Route element={<AdminLayout />}>
//                 <Route index element={<AdminDashboard />} />
//                 <Route path="utilisateurs" element={<AdminUsers />} />
//                 <Route path="categories" element={<AdminCategories />} />
//                 <Route path="moderation" element={<AdminModeration />} />
//                 <Route path="promotions" element={<AdminPromotions />} />
//                 <Route path="journal" element={<AdminModerationLog />} />
//                 <Route path="parametres" element={<AdminSettings />} />
//                 {/* Liens du tableau de bord : sections pas encore développées */}
//                 <Route path="signalements" element={<AdminPlaceholder title="Signalements" icon="flag">La gestion des signalements arrive bientôt.</AdminPlaceholder>} />
//                 <Route path="commandes" element={<AdminPlaceholder title="Commandes" icon="receipt_long">Le suivi des commandes et des litiges arrive bientôt.</AdminPlaceholder>} />
//                 <Route path="*" element={<AdminPlaceholder title="Page introuvable" icon="search_off">Cette page n’existe pas dans le back-office.</AdminPlaceholder>} />
//               </Route>
//             </Route>

//             {/* LAYOUT COMMUN (navbar + footer) */}
//             <Route element={<MainLayout />}>
//               {/* Public */}
//               <Route path="/" element={<Home />} />

//               {/* Connecté (tous rôles) */}
//               <Route element={<ProtectedRoute />}>
//                 <Route path="/profile" element={<Profile />} />
//               </Route>

//              <Route path="/annonces/:id" element={<AnnonceDetail />} />
//              <Route path="/mes-annonces" element={<MesAnnonces />} />
//              <Route path="/publier" element={<PublierAnnonce />} />
//              <Route path="/mes-annonces/modifier/:id" element={<PublierAnnonce />} />

//               {/* Vendeur uniquement */}
//               <Route element={<ProtectedRoute allowedRoles={["vendeur", "admin"]} />}>
//                 {/* <Route path="/vendeur" element={<VendeurDashboard />} /> */}
//               </Route>

//               <Route path="*" element={<NotFound />} />
//             </Route>
//           </Routes>
//         </Suspense>
//       </ToastProvider>
//     </BrowserRouter>
//   );
// }



// src/App.jsx
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import { ToastProvider } from "./components/ui";
import Home from "./pages/Home";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Profile from './pages/Profile';

import AnnonceDetail from "./pages/AnnonceDetail";
import MesAnnonces from "./pages/Mesannonce";
import PublierAnnonce from "./pages/PublierAnnonce";

//  Import des nouvelles pages
import Panier from "./pages/Panier";
import SearchMap from "./pages/SearchMap";
import SearchResults from "./pages/SearchResults";
import MesCommandes from "./pages/MesCommandes";
import CommandeDetail from "./pages/CommandeDetail";
import Checkout from "./pages/Checkout"; 
// (Optionnel : si tu as une page dédiée pour valider la commande)

// import VendeurDashboard from './pages/vendeur/Dashboard';
import NotFound from "./pages/NotFound";

// Back-office : chargé à la demande (le site public ne télécharge pas le code ni le CSS de l'admin)
const AdminRoute = lazy(() => import("./components/admin/AdminRoute"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminCategories = lazy(() => import("./pages/admin/Categories"));
const AdminModeration = lazy(() => import("./pages/admin/Moderation"));
const AdminPromotions = lazy(() => import("./pages/admin/Promotions"));
const AdminModerationLog = lazy(() => import("./pages/admin/ModerationLog"));
const AdminSettings = lazy(() => import("./pages/admin/Settings"));
const AdminPlaceholder = lazy(() => import("./pages/admin/Placeholder"));

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Suspense fallback={null}>
          <Routes>
            {/* AUTH (réservées aux non-connectés) */}
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            {/* BACK-OFFICE (admin uniquement) — son propre cadre, sans navbar ni footer du site */}
            <Route path="/admin" element={<AdminRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="utilisateurs" element={<AdminUsers />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="moderation" element={<AdminModeration />} />
                <Route path="promotions" element={<AdminPromotions />} />
                <Route path="journal" element={<AdminModerationLog />} />
                <Route path="parametres" element={<AdminSettings />} />
                <Route path="signalements" element={<AdminPlaceholder title="Signalements" icon="flag">La gestion des signalements arrive bientôt.</AdminPlaceholder>} />
                <Route path="commandes" element={<AdminPlaceholder title="Commandes" icon="receipt_long">Le suivi des commandes et des litiges arrive bientôt.</AdminPlaceholder>} />
                <Route path="*" element={<AdminPlaceholder title="Page introuvable" icon="search_off">Cette page n’existe pas dans le back-office.</AdminPlaceholder>} />
              </Route>
            </Route>

            {/* TUNNEL DE COMMANDE (D-051) — en-tête épuré, sans navbar ni footer */}
            <Route element={<ProtectedRoute />}>
              <Route path="/commander" element={<Checkout />} />
            </Route>

            {/* LAYOUT COMMUN (navbar + footer) */}
            <Route element={<MainLayout />}>
              
              {/* --- ROUTES PUBLIQUES --- */}
              <Route path="/" element={<Home />} />
              <Route path="/annonces/:id" element={<AnnonceDetail />} />
               <Route path="/recherche" element={<SearchResults />} />
               <Route path="/categories" element={<SearchResults />} />
               <Route path="/categorie/:slug" element={<SearchResults />} /> 
               <Route path="/recherche-carte" element={<SearchMap />} />
              {/* --- ROUTES PROTÉGÉES (Connexion requise) --- */}
              <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<Profile />} />
                
                {/* Gestion des annonces (vendeur) */}
                <Route path="/mes-annonces" element={<MesAnnonces />} />
                <Route path="/publier" element={<PublierAnnonce />} />
                <Route path="/mes-annonces/modifier/:id" element={<PublierAnnonce />} />

                {/* ✅ Panier et Commandes */}
                <Route path="/panier" element={<Panier />} />
                <Route path="/mes-commandes" element={<MesCommandes />} />
                <Route path="/commandes/:id" element={<CommandeDetail />} />
              </Route>

              {/* Vendeur uniquement (si tu as un dashboard dédié plus tard) */}
              <Route element={<ProtectedRoute allowedRoles={["vendeur", "admin"]} />}>
                {/* <Route path="/vendeur" element={<VendeurDashboard />} /> */}
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </ToastProvider>
    </BrowserRouter>
  );
}