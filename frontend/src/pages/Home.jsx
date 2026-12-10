// src/pages/Home.jsx — Accueil (maquette D-030, MVP).
// Uniquement du contenu réel ou des promesses tenues par le MVP : pas de ventes flash,
// d'enchères, de parrainage ni de boutiques Pro ([V1.x] / [V2]), pas de « vendeur vérifié »
// (vérification reportée après le financement).
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnnonces } from '../hooks/useAnnonces';
import { useCategories } from '../hooks/useCategories';
import { useParametresPublics } from '../hooks/useParametres';
import { categoryPath } from '../config/navigation';
import CategoriesMenu from '../components/home/CategoriesMenu';
import HeroBanner from '../components/home/HeroBanner';
import AnnonceCard from '../components/home/AnnonceCard';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/Icon';

const POP_PASTELS = ['#ede9fe', '#fef3c7', '#dcfce7', '#dbeafe', '#ffedd5', '#f3e8ff', '#fce7f3', '#e0f2fe'];
const NB_ANNONCES = 12;

// Icône d'une catégorie : celle de l'API, sinon devinée à partir du nom.
const getCatIconName = (cat) => {
  if (cat?.icon) return cat.icon;
  if (cat?.icone) return cat.icone;
  const key = `${cat?.slug || ''} ${cat?.nom || ''}`.toLowerCase();
  if (key.includes('teleph') || key.includes('téléph') || key.includes('phone') || key.includes('tablette')) return 'smartphone';
  if (key.includes('info') || key.includes('ordi') || key.includes('pc') || key.includes('laptop')) return 'laptop_mac';
  if (key.includes('mode') || key.includes('beaute') || key.includes('beauté')) return 'checkroom';
  if (key.includes('maison') || key.includes('salon') || key.includes('deco') || key.includes('déco')) return 'chair';
  if (key.includes('electro') || key.includes('électro')) return 'kitchen';
  if (key.includes('vehic') || key.includes('véhic') || key.includes('auto')) return 'directions_car';
  if (key.includes('audio') || key.includes('son')) return 'headphones';
  return 'category';
};

export default function Home() {
  // Filtre rapide : « tout », une catégorie (id) ou « neuf ». Envoyé à l'API, pas filtré ici.
  const [filtre, setFiltre] = useState('tout');
  const params = useMemo(() => ({
    page: 1,
    par_page: NB_ANNONCES,
    categorie_id: /^\d+$/.test(filtre) ? filtre : undefined,
    etat: filtre === 'neuf' ? 'neuf' : undefined,
  }), [filtre]);

  const { data, isLoading, isError, refetch, isFetching } = useAnnonces(params);
  const { data: categories, isLoading: isLoadingCats } = useCategories();
  const { data: parametres } = useParametresPublics();
  const delaiLitige = parametres?.delai_confirmation_heures ?? 72;

  const annonces = useMemo(() => (Array.isArray(data?.data) ? data.data : []), [data]);
  const apiCategories = useMemo(() => (Array.isArray(categories) ? categories : []), [categories]);
  const filtres = useMemo(() => [
    { id: 'tout', label: 'Tout' },
    ...apiCategories.slice(0, 4).map((c) => ({ id: String(c.id), label: c.nom })),
    { id: 'neuf', label: 'Neuf' },
  ], [apiCategories]);
  const vedette = apiCategories[0];

  const reassurance = [
    { id: 'protege', icon: 'verified_user', tone: 'violet', title: 'Paiement protégé', desc: 'Le vendeur est payé après réception' },
    { id: 'livraison', icon: 'payments', tone: 'gold', title: 'Paiement à la livraison', desc: 'En espèces, après avoir vérifié l’article' },
    { id: 'code', icon: 'pin', tone: 'green', title: 'Code de remise', desc: 'Le vendeur est payé quand vous donnez votre code' },
    { id: 'litige', icon: 'support_agent', tone: 'amber', title: 'Un souci ?', desc: `Ouvrez un litige sous ${delaiLitige} h` },
  ];

  return (
    <div className="site-wrap page home-page" style={{ paddingTop: '24px' }}>
      {/* 1. Catégories (API) + bannière de recherche + cartes latérales */}
      <section className="home-top-grid" aria-label="Mise en avant">
        <div className="home-top-grid__cats">
          <CategoriesMenu />
        </div>

        <div className="home-top-grid__hero">
          <HeroBanner />
        </div>

        <div className="home-top-grid__side">
          {vedette && (
            <div className="promo-side-card promo-side-card--light">
              <span className="promo-side-card__tag">À LA UNE</span>
              <h3 className="promo-side-card__title">{vedette.nom}</h3>
              <p className="promo-side-card__sub">Les dernières annonces vérifiées par notre équipe</p>
              <Link to={categoryPath(vedette.slug)} className="promo-side-card__link">Découvrir →</Link>
            </div>
          )}

          <div className="promo-side-card promo-side-card--dark">
            <span className="promo-side-card__badge">Confiance</span>
            <h3 className="promo-side-card__title">Votre code, votre garantie</h3>
            <p className="promo-side-card__sub">Ne le donnez qu’après avoir vérifié l’article : c’est lui qui déclenche le paiement du vendeur.</p>
            <Link to="/aide" className="promo-side-card__link promo-side-card__link--light">Comment ça marche →</Link>
          </div>
        </div>
      </section>

      {/* 2. Réassurance */}
      <section className="trust-strip panel" aria-label="Nos garanties">
        {reassurance.map((item) => (
          <div key={item.id} className="trust-strip__item">
            <span className={`trust-strip__icon trust-strip__icon--${item.tone}`}>
              <Icon name={item.icon} size={20} />
            </span>
            <div>
              <strong className="trust-strip__title">{item.title}</strong>
              <p className="trust-strip__desc">{item.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Catégories populaires (API) */}
      <section className="home-section popular-cats-section" aria-label="Catégories populaires">
        <div className="home-section__header">
          <h2 className="t-h2">Catégories populaires</h2>
          <Link to="/categories" className="section-action-link">Toutes les catégories →</Link>
        </div>

        <div className="popular-cats-row">
          {isLoadingCats
            ? [...Array(6)].map((_, idx) => (
              <div key={idx} className="popular-cat-bubble">
                <div className="skeleton popular-cat-bubble__circle" />
                <div className="skeleton" style={{ width: '70px', height: '12px', marginTop: '8px' }} />
              </div>
            ))
            : apiCategories.map((cat, idx) => (
              <Link key={cat.id} to={categoryPath(cat.slug)} className="popular-cat-bubble">
                <span className="popular-cat-bubble__circle" style={{ background: POP_PASTELS[idx % POP_PASTELS.length] }}>
                  <Icon name={getCatIconName(cat)} size={26} />
                </span>
                <span className="popular-cat-bubble__label">{cat.nom}</span>
              </Link>
            ))}
        </div>
      </section>

      {/* 4. Vendre + litige (maquette D-030) */}
      <section className="home-section cta-banners" aria-label="Vendre et paiement protégé">
        <div className="cta-banner cta-banner--pro">
          <div className="cta-banner__content">
            <span className="cta-banner__pill"><Icon name="sell" size={14} /> Vendre</span>
            <h3 className="cta-banner__title">Vendez en 2 minutes, soyez payé sur Mobile Money.</h3>
            <p className="cta-banner__desc">Publication gratuite. L’acheteur paie sur ALIMMA, vous recevez l’argent après la remise.</p>
            <Link to="/publier" className="cta-banner__btn cta-banner__btn--white">Publier une annonce</Link>
          </div>
        </div>

        <div className="cta-banner cta-banner--referral">
          <div className="cta-banner__content">
            <span className="cta-banner__eyebrow">PAIEMENT PROTÉGÉ</span>
            <h3 className="cta-banner__title">Un souci ? Ouvrez un litige sous {delaiLitige} h.</h3>
            <p className="cta-banner__desc">Votre argent reste bloqué tant que vous n’avez pas donné votre code de remise.</p>
            <Link to="/aide" className="cta-banner__btn cta-banner__btn--violet">Comment ça marche</Link>
          </div>
          <div className="cta-banner__gift" aria-hidden="true">
            <Icon name="verified_user" size={34} />
          </div>
        </div>
      </section>

      {/* 5. Recommandé pour vous */}
      <section className="home-section home-main" aria-labelledby="home-reco">
        <div className="home-main__header">
          <div>
            <h2 className="t-h2" id="home-reco">Recommandé pour vous</h2>
            <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Annonces récentes, vérifiées avant publication</p>
          </div>

          <div className="home-filters" role="group" aria-label="Filtres rapides">
            {filtres.map((f) => (
              <button key={f.id} type="button" aria-pressed={filtre === f.id}
                className={`home-filter-btn ${filtre === f.id ? 'is-active' : ''}`} onClick={() => setFiltre(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading && (
          <div className="home-state"><Icon name="progress_activity" /><span>Chargement des annonces…</span></div>
        )}

        {isError && (
          <div className="home-state home-state--error" role="alert">
            <p>Impossible de charger les annonces pour le moment.</p>
            <Button type="button" onClick={() => refetch()} loading={isFetching}>Réessayer</Button>
          </div>
        )}

        {!isLoading && !isError && annonces.length === 0 && (
          <div className="home-state">
            <p>{filtre === 'tout' ? 'Aucune annonce disponible pour le moment.' : 'Aucune annonce pour ce filtre.'}</p>
          </div>
        )}

        {!isLoading && !isError && annonces.length > 0 && (
          <>
            <div className="annonces-grid" aria-busy={isFetching || undefined}>
              {annonces.map((annonce) => <AnnonceCard key={annonce.id} annonce={annonce} />)}
            </div>
            <div className="home-more">
              <Link to="/recherche" className="see-more-btn">Voir plus d’annonces</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
