


import { Link } from "react-router-dom";
import { Icon } from "../ui";
import { TOPBAR_LINKS } from "../../config/navigation";

/** Bandeau sombre : promesses de service à gauche, liens utiles à droite. */
export default function TopBar() {
  return (
    <div className="topbar">
      <div className="site-wrap topbar__inner">
        <ul className="topbar__info">
          <li>
            <Icon name="verified_user" size={18} /> Paiement protégé : argent bloqué jusqu’à la remise
          </li>
          <li>
            <Icon name="smartphone" size={18} /> Paiement MTN MoMo, Orange Money ou à la livraison
          </li>
        </ul>
        <nav className="topbar__links" aria-label="Liens utiles">
          {TOPBAR_LINKS.map((l) => (
            <Link key={l.to} to={l.to}>{l.label}</Link>
          ))}
        </nav>
      </div>
    </div>
  );
}