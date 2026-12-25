// src/layouts/AdminLayout.jsx — cadre du back-office : barre latérale (desktop), barre sombre + onglets (mobile/tablette)
import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import "../styles/admin.css";
import { Avatar, Icon, IconButton, Logo, Spinner } from "../components/ui";
import { ConfirmDialog, Drawer } from "../components/admin";
import { AdminProvider } from "../contexts/AdminContext";
import { useAdminContext } from "../hooks/useAdminContext";
import { useAuthContext } from "../hooks/useAuthContext";
import { useLogout } from "../hooks/useAuth";
import { ADMIN_TITLES, navPourRole, roleMeta } from "../config/admin";

export default function AdminLayout() {
  return (
    <AdminProvider>
      <Shell />
    </AdminProvider>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthContext();
  const { menuOpen, openMenu, closeMenu } = useAdminContext();
  const logoutMutation = useLogout();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [search, setSearch] = useState("");

  const title = ADMIN_TITLES[pathname.replace(/\/$/, "")] ?? "Administration";

  // Ferme le menu mobile et remet le défilement en haut à chaque changement de page
  useEffect(() => { closeMenu(); window.scrollTo(0, 0); }, [pathname, closeMenu]);

  const askLogout = () => { closeMenu(); setLogoutOpen(true); };
  const confirmLogout = () =>
    logoutMutation.mutate(undefined, {
      onSettled: () => { logout(); setLogoutOpen(false); navigate("/login", { replace: true }); },
    });

  // La recherche du bandeau mène à la liste des utilisateurs (la page lit ?q=)
  const onSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/admin/utilisateurs?q=${encodeURIComponent(q)}` : "/admin/utilisateurs");
  };

  return (
    <div className="adm">
      <a href="#adm-contenu" className="skip-link">Aller au contenu</a>

      {/* Mobile + tablette */}
      <header className="adm-mtop">
        <div className="adm-mtop__bar">
          <IconButton icon="menu" variant="ghost" className="adm-mtop__burger" aria-label="Ouvrir le menu" aria-expanded={menuOpen} onClick={openMenu} />
          <p className="adm-mtop__title">{title}</p>
          <Link to="/admin" className="adm-mtop__brand" aria-label="ALIMMA — tableau de bord"><Logo inverse /></Link>
          <span className="adm-pill adm-mtop__pill">Administration</span>
          <span className="adm-mtop__avatar"><Avatar size="s" name={user?.nom} className="adm-avatar-dark" /></span>
        </div>
        <nav className="adm-tabs" aria-label="Sections du back-office">
          {navPourRole(user?.role).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="adm-tabs__link">{item.label}</NavLink>
          ))}
        </nav>
      </header>

      {/* Desktop */}
      <aside className="adm-side" aria-label="Navigation du back-office">
        <SideContent user={user} onLogout={askLogout} />
      </aside>

      <div className="adm-main">
        <div className="adm-top">
          <form className="adm-top__search" role="search" onSubmit={onSearch}>
            <Icon name="search" size={22} />
            <input type="search" placeholder="Rechercher un utilisateur…" aria-label="Rechercher un utilisateur" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <div className="adm-top__right">
            {/* Les pages y affichent leurs actions (<TopbarActions>) */}
            <div className="adm-top__slot" id="adm-topbar-slot" />
            <div className="adm-userchip">
              <Avatar size="s" name={user?.nom} />
              <span>{user?.nom}</span>
            </div>
          </div>
        </div>

        <main id="adm-contenu" className="adm-content" tabIndex={-1}>
          <Suspense fallback={<div className="adm-loading" role="status"><Spinner /> Chargement…</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Menu mobile */}
      <Drawer open={menuOpen} onClose={closeMenu} title="Menu" placement="left" hideHeader panelClassName="adm-drawer__panel--dark">
        <div className="adm-side--drawer">
          <SideContent user={user} onLogout={askLogout} onNavigate={closeMenu} />
        </div>
      </Drawer>

      <ConfirmDialog open={logoutOpen} tone="primary" title="Se déconnecter ?" confirmLabel="Se déconnecter" pending={logoutMutation.isPending}
        onConfirm={confirmLogout} onCancel={() => setLogoutOpen(false)}>
        Vous devrez vous reconnecter pour accéder au back-office.
      </ConfirmDialog>
    </div>
  );
}

function SideContent({ user, onLogout, onNavigate }) {
  return (
    <>
      <div className="adm-side__brand">
        <Link to="/admin" onClick={onNavigate} aria-label="ALIMMA — tableau de bord"><Logo inverse /></Link>
        <span className="adm-pill">Administration</span>
      </div>
      <nav className="adm-side__nav" aria-label="Sections du back-office">
        {navPourRole(user?.role).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="adm-side__link" onClick={onNavigate}>
            <Icon name={item.icon} size={22} /> {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="adm-side__user">
        <Avatar size="s" name={user?.nom} className="adm-avatar-dark" />
        <div>
          <p>{user?.nom}</p>
          <small>{roleMeta(user?.role).label}</small>
        </div>
        <IconButton icon="logout" variant="ghost" className="adm-side__logout" aria-label="Se déconnecter" onClick={onLogout} />
      </div>
    </>
  );
}
