import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import RetourEnHaut from "./components/layout/RetourEnHaut";
import BandeauDemo from "./components/layout/BandeauDemo";
import { ToastProvider } from "./components/ui";
import Home from "./pages/Home";
import Register from "./pages/Register";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import Profile from './pages/Profile';

import AnnonceDetail from "./pages/AnnonceDetail";
import MesAnnonces from "./pages/Mesannonce";
import PublierAnnonce from "./pages/PublierAnnonce";

import SearchMap from "./pages/SearchMap";
import SearchResults from "./pages/SearchResults";
import MesCommandes from "./pages/MesCommandes";
import Favoris from "./pages/Favoris";
import CommandeDetail from "./pages/CommandeDetail";
import OuvrirLitige from "./pages/OuvrirLitige";
import LitigeDetail from "./pages/LitigeDetail";
import MesVentes from "./pages/MesVentes";
import Reversements from "./pages/Reversements";
import Checkout from "./pages/Checkout";
import PaiementCommande from "./pages/PaiementCommande";

import NotFound from "./pages/NotFound";
import Aide from "./pages/Aide";
import Legal from "./pages/Legal";
import ProfilVendeur from "./pages/ProfilVendeur";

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
const AdminLitiges = lazy(() => import("./pages/admin/Litiges"));
const AdminSignalements = lazy(() => import("./pages/admin/Signalements"));

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <RetourEnHaut />
        <BandeauDemo />
        <Suspense fallback={null}>
          <Routes>
            {/* AUTH (réservées aux non-connectés) */}
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
            </Route>

            {/* BACK-OFFICE (administrateurs, et modérateurs pour la modération) — son propre cadre, sans navbar ni footer du site */}
            <Route path="/admin" element={<AdminRoute />}>
              <Route element={<AdminLayout />}>
                {/* Modération : modérateurs et administrateurs */}
                <Route path="moderation" element={<AdminModeration />} />
                <Route path="litiges" element={<AdminLitiges />} />
                <Route path="signalements" element={<AdminSignalements />} />
                {/* Administration : administrateurs seulement */}
                <Route element={<AdminRoute adminSeulement />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="utilisateurs" element={<AdminUsers />} />
                  <Route path="categories" element={<AdminCategories />} />
                  <Route path="promotions" element={<AdminPromotions />} />
                  <Route path="journal" element={<AdminModerationLog />} />
                  <Route path="parametres" element={<AdminSettings />} />
                  <Route path="commandes" element={<AdminPlaceholder title="Commandes" icon="receipt_long">Le suivi des commandes arrive bientôt.</AdminPlaceholder>} />
                </Route>
                <Route path="*" element={<AdminPlaceholder title="Page introuvable" icon="search_off">Cette page n’existe pas dans le back-office.</AdminPlaceholder>} />
              </Route>
            </Route>

            {/* TUNNEL D'ACHAT DIRECT (D-051) — une commande = une annonce ; en-tête épuré, sans navbar ni footer */}
            <Route element={<ProtectedRoute />}>
              <Route path="/commander/:annonceId" element={<Checkout />} />
              <Route path="/commandes/:id/paiement" element={<PaiementCommande />} />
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
              {/* Aide (D-116) et pages légales (D-100) ; anciennes adresses redirigées. */}
              <Route path="/vendeurs/:id" element={<ProfilVendeur />} />
              <Route path="/aide" element={<Aide />} />
              <Route path="/legal/:page" element={<Legal />} />
              <Route path="/cgu" element={<Navigate to="/legal/cgu" replace />} />
              <Route path="/confidentialite" element={<Navigate to="/legal/confidentialite" replace />} />
              <Route path="/mentions-legales" element={<Navigate to="/legal/mentions-legales" replace />} />
              {/* --- ROUTES PROTÉGÉES (Connexion requise) --- */}
              <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<Profile />} />
                
                {/* Gestion des annonces (vendeur) */}
                <Route path="/mes-annonces" element={<MesAnnonces />} />
                <Route path="/publier" element={<PublierAnnonce />} />
                <Route path="/mes-annonces/modifier/:id" element={<PublierAnnonce />} />

                {/* Commandes (pas de panier au MVP : achat direct) */}
                <Route path="/mes-commandes" element={<MesCommandes />} />
                <Route path="/favoris" element={<Favoris />} />
                <Route path="/commandes/:id" element={<CommandeDetail />} />
                <Route path="/commandes/:id/litige" element={<OuvrirLitige />} />
                <Route path="/litiges/:id" element={<LitigeDetail />} />

                {/* Espace vendeur (tout utilisateur peut vendre) */}
                <Route path="/mes-ventes" element={<MesVentes />} />
                <Route path="/reversements" element={<Reversements />} />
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