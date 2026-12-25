import { Outlet } from "react-router-dom";
import TopBar from "./TopBar";
import Navbar from "./NavBar";
import CategoryNav from "./CategoryNav";
import Footer from "./Footer";

/** Pages avec en-tête et pied de page : TopBar → Navbar (logo, recherche, compte, panier) → CategoryNav → contenu → Footer. */
export default function MainLayout() {
  return (
    <div className="site">
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <TopBar />
      <Navbar />
      <CategoryNav />
      <main id="contenu" className="site__main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}