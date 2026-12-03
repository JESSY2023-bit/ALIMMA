import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="site-wrap page not-found-page">
      <div className="panel not-found-card">
        <p className="not-found-code">404</p>
        <h1 className="t-h2 not-found-title">Page introuvable</h1>
        <p className="t-petit not-found-desc">
          Oups, cette page n&apos;existe pas ou a été déplacée.
        </p>
        <Link to="/" className="ui-btn ui-btn--primary">
          Retour à l&apos;accueil
        </Link>
      </div>
    </section>
  );
}