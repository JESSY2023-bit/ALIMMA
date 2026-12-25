// src/pages/Legal.jsx — Pages légales (maquette D-100) : /legal/:page.
// Textes dans config/legal.js (projets à faire valider par un juriste).
import { Link, Navigate, useParams } from 'react-router-dom';
import { Icon } from '../components/ui/Icon';
import { useParametresPublics } from '../hooks/useParametres';
import { PAGES_LEGALES, VERSION_LEGALE, contenuLegal } from '../config/legal';

export default function Legal() {
  const { page } = useParams();
  const { data: params } = useParametresPublics();
  const meta = PAGES_LEGALES.find((p) => p.slug === page);
  if (!meta) return <Navigate to="/legal/cgu" replace />;

  const doc = contenuLegal(page, {
    confirmation: params?.delai_confirmation_heures ?? 72,
    litige: params?.delai_reponse_litige_heures ?? 48,
    paiement: params?.delai_paiement_minutes ?? 15,
    vendeur: params?.delai_reponse_vendeur_heures ?? 24,
    frais: params?.frais_livraison_fcfa ?? null,
  });

  return (
    <div className="site-wrap legal">
      <aside className="legal__nav">
        <nav aria-label="Informations légales">
          <ul className="legal__pages">
            {PAGES_LEGALES.map((p) => (
              <li key={p.slug}>
                <Link to={`/legal/${p.slug}`} aria-current={p.slug === page ? 'page' : undefined}>
                  <Icon name={p.icon} size={20} /> {p.titre}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav className="legal__sommaire" aria-label="Sommaire">
          <h2>Sommaire</h2>
          <ol>
            {doc.articles.map(([titre], i) => (
              <li key={titre}><a href={`#article-${i + 1}`}>{i + 1}. {titre}</a></li>
            ))}
          </ol>
        </nav>
      </aside>

      <article className="legal__doc">
        <nav className="ui-crumb" aria-label="Fil d’Ariane">
          <Link to="/">Accueil</Link> <Icon name="chevron_right" size={16} /> <span>Informations légales</span>
          <Icon name="chevron_right" size={16} /> <span aria-current="page">{meta.court}</span>
        </nav>
        <h1>{meta.titre}</h1>
        <p className="legal__version">{VERSION_LEGALE}</p>
        <p className="legal__projet" role="note">
          <Icon name="edit_note" size={20} /> Texte en cours de validation juridique : il décrit le fonctionnement actuel d’ALIMMA mais n’a pas encore de valeur contractuelle définitive.
        </p>
        <div className="legal__essentiel">
          <h2>L’essentiel en 30 secondes</h2>
          <ul>{doc.essentiel.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
        {doc.articles.map(([titre, texte], i) => (
          <section key={titre} id={`article-${i + 1}`}>
            <h2>Article {i + 1} — {titre}</h2>
            <p>{texte}</p>
          </section>
        ))}
      </article>
    </div>
  );
}
