


// import { useEffect, useMemo, useState } from 'react';
// import { Link } from 'react-router-dom';
// import { useAnnonces } from '../hooks/useAnnonces';
// import { useCategories } from '../hooks/useCategories';
// import { categoryPath } from '../config/navigation';
// import CategoriesMenu from '../components/home/CategoriesMenu';
// import HeroBanner from '../components/home/HeroBanner';
// import AnnonceCard from '../components/home/AnnonceCard';
// import { Button } from '../components/ui/button';
// import { Icon } from '../components/ui/Icon';

// const REASSURANCE_ITEMS = [
//   {
//     id: 'protected',
//     icon: 'verified_user',
//     title: 'Paiement protégé',
//     subtitle: 'Le vendeur est payé après réception',
//     tone: 'violet',
//   },
//   {
//     id: 'delivery-pay',
//     icon: 'payments',
//     title: 'Paiement à la livraison',
//     subtitle: 'En espèces · Mobile Money bientôt',
//     tone: 'gold',
//   },
//   {
//     id: 'tracked',
//     icon: 'local_shipping',
//     title: 'Livraison suivie',
//     subtitle: 'Colis scanné à chaque étape',
//     tone: 'green',
//   },
//   {
//     id: 'verified',
//     icon: 'workspace_premium',
//     title: 'Vendeurs vérifiés',
//     subtitle: 'Identité contrôlée, avis réels',
//     tone: 'amber',
//   },
// ];

// const POP_PASTELS = ['#ede9fe', '#fef3c7', '#dcfce7', '#dbeafe', '#ffedd5', '#f3e8ff', '#fce7f3', '#e0f2fe'];

// const getCatIconName = (cat) => {
//   if (cat?.icon) return cat.icon;
//   if (cat?.icone) return cat.icone;
//   const key = `${cat?.slug || ''} ${cat?.nom || ''}`.toLowerCase();
//   if (key.includes('teleph') || key.includes('téléph') || key.includes('phone') || key.includes('tablette')) return 'smartphone';
//   if (key.includes('info') || key.includes('ordi') || key.includes('pc') || key.includes('laptop')) return 'laptop_mac';
//   if (key.includes('mode') || key.includes('beaute') || key.includes('beauté')) return 'checkroom';
//   if (key.includes('maison') || key.includes('salon') || key.includes('deco') || key.includes('déco')) return 'chair';
//   if (key.includes('electro') || key.includes('électro')) return 'kitchen';
//   if (key.includes('vehic') || key.includes('véhic') || key.includes('auto')) return 'directions_car';
//   if (key.includes('audio') || key.includes('son')) return 'headphones';
//   return 'category';
// };

// const BOUTIQUES_PRO = [
//   {
//     id: 'te',
//     initiales: 'TE',
//     nom: 'Tech Express Akwa',
//     note: '4,9',
//     ville: 'Douala',
//     abonnes: '1 240 abonnés',
//     accent: '#3b2875',
//     previews: ['smartphone', 'laptop_mac', 'watch'],
//   },
//   {
//     id: 'md',
//     initiales: 'MD',
//     nom: 'Maison Déco Bastos',
//     note: '4,7',
//     ville: 'Yaoundé',
//     abonnes: '860 abonnés',
//     accent: '#f59e0b',
//     previews: ['chair', 'kitchen', 'speaker'],
//   },
//   {
//     id: 'sg',
//     initiales: 'SG',
//     nom: 'Son & Gaming Bonapriso',
//     note: '4,8',
//     ville: 'Douala',
//     abonnes: '512 abonnés',
//     accent: '#1f2937',
//     previews: ['headphones', 'sports_esports', 'speaker'],
//   },
//   {
//     id: 'bi',
//     initiales: 'BI',
//     nom: 'Bureau Info Pro',
//     note: '4,6',
//     ville: 'Bafoussam',
//     abonnes: '305 abonnés',
//     accent: '#15803d',
//     previews: ['desktop_windows', 'devices', 'laptop_mac'],
//   },
// ];

// export default function Home() {
//   const [page, setPage] = useState(1);
//   const [activeFilter, setActiveFilter] = useState('tout');
//   const [followedShops, setFollowedShops] = useState({});
//   const [secondsLeft, setSecondsLeft] = useState(5 * 3600 + 42 * 60 + 18);
//   const parPage = 12;

//   const { data, isLoading, isError, error } = useAnnonces({ page, par_page: parPage });
//   const { data: categories, isLoading: isLoadingCats } = useCategories();

//   useEffect(() => {
//     const timer = window.setInterval(() => {
//       setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
//     }, 1000);
//     return () => window.clearInterval(timer);
//   }, []);

//   const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
//   const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
//   const secs = String(secondsLeft % 60).padStart(2, '0');

//   const displayAnnonces = Array.isArray(data?.data) ? data.data : [];
//   const totalPages = data?.pagination?.total_pages ?? 1;
//   const apiCategories = Array.isArray(categories) ? categories : [];

//   const flashAnnonces = useMemo(() => {
//     const promos = displayAnnonces.filter(
//       (a) => Boolean(a.promo_pourcentage) || Boolean(a.ancien_prix)
//     );
//     return (promos.length ? promos : displayAnnonces).slice(0, 6);
//   }, [displayAnnonces]);

//   const quickFilters = useMemo(() => {
//     const fromApi = apiCategories.map((cat) => ({
//       id: cat.slug || String(cat.id),
//       label: cat.nom,
//     }));
//     return [{ id: 'tout', label: 'Tout' }, ...fromApi];
//   }, [apiCategories]);

//   const filteredAnnonces = useMemo(() => {
//     if (activeFilter === 'tout') return displayAnnonces;
//     return displayAnnonces.filter((a) => {
//       const slug = (a.categorie_slug || a.categorie || '').toLowerCase();
//       return slug.includes(activeFilter.toLowerCase());
//     });
//   }, [displayAnnonces, activeFilter]);

//   const toggleFollowShop = (shopId) => {
//     setFollowedShops((prev) => ({ ...prev, [shopId]: !prev[shopId] }));
//   };

//   if (isError) console.error('Erreur annonces :', error);

//   return (
//     <div className="site-wrap page home-page" style={{ paddingTop: '24px' }}>
//       {/* 1. Ligne haute : Catégories (API) + HeroBanner + Cartes latérales */}
//       <section className="home-top-grid" aria-label="Mise en avant">
//         <div className="home-top-grid__cats">
//           <CategoriesMenu />
//         </div>

//         <div className="home-top-grid__hero">
//           <HeroBanner />
//         </div>

//         <div className="home-top-grid__side">
//           <div className="promo-side-card promo-side-card--light">
//             <span className="promo-side-card__tag">MAISON</span>
//             <h3 className="promo-side-card__title">Salons &amp; déco</h3>
//             <p className="promo-side-card__sub">jusqu&apos;à -30 %</p>
//             <Link
//               to={apiCategories[0]?.slug ? categoryPath(apiCategories[0].slug) : '/categories'}
//               className="promo-side-card__link"
//             >
//               Découvrir →
//             </Link>
//           </div>

//           <div className="promo-side-card promo-side-card--dark">
//             <span className="promo-side-card__badge">02 h 14</span>
//             <h3 className="promo-side-card__title">Enchère du jour</h3>
//             <p className="promo-side-card__sub">Enceinte Beosound</p>
//             <strong className="promo-side-card__price">110 000 FCFA</strong>
//             <Link to="/encheres" className="promo-side-card__link promo-side-card__link--light">
//               J&apos;en profite →
//             </Link>
//           </div>
//         </div>
//       </section>

//       {/* 2. Réassurance / paiement rapide sécurisé */}
//       <section className="trust-strip panel" aria-label="Paiement groupé et livraison suivie">
//         {REASSURANCE_ITEMS.map((item) => (
//           <div key={item.id} className="trust-strip__item">
//             <span className={`trust-strip__icon trust-strip__icon--${item.tone}`}>
//               <Icon name={item.icon} size={20} />
//             </span>
//             <div>
//               <strong className="trust-strip__title">{item.title}</strong>
//               <p className="trust-strip__desc">{item.subtitle}</p>
//             </div>
//           </div>
//         ))}
//       </section>

//       {/* 3. Ventes flash (bandeau jaune/orangé + compteur + grille 6 colonnes) */}
//       <section className="home-section flash-section" aria-label="Ventes flash">
//         <div className="flash-banner">
//           <div className="flash-banner__left">
//             <span className="flash-banner__title">
//               <Icon name="bolt" filled size={20} /> Ventes flash
//             </span>
//             <span className="flash-banner__label">Se termine dans</span>
//             <span className="flash-banner__clock" aria-live="polite">
//               <kbd>{hrs}</kbd>:<kbd>{mins}</kbd>:<kbd>{secs}</kbd>
//             </span>
//           </div>

//           <Link to="/ventes-flash" className="flash-banner__link">
//             Tout voir →
//           </Link>
//         </div>

//         {flashAnnonces.length > 0 && (
//           <div className="annonces-grid flash-grid">
//             {flashAnnonces.map((annonce) => (
//               <AnnonceCard key={`flash-${annonce.id}`} annonce={annonce} />
//             ))}
//           </div>
//         )}
//       </section>

//       {/* 4. Catégories populaires (cercles pastel issues de l'API) */}
//       <section className="home-section popular-cats-section" aria-label="Catégories populaires">
//         <div className="home-section__header">
//           <h2 className="t-h2">Catégories populaires</h2>
//           <Link to="/categories" className="section-action-link">
//             Toutes les catégories →
//           </Link>
//         </div>

//         {isLoadingCats ? (
//           <div className="popular-cats-row">
//             {[...Array(6)].map((_, idx) => (
//               <div key={idx} className="popular-cat-bubble">
//                 <div className="skeleton popular-cat-bubble__circle" />
//                 <div className="skeleton" style={{ width: '70px', height: '12px', marginTop: '8px' }} />
//               </div>
//             ))}
//           </div>
//         ) : (
//           <div className="popular-cats-row">
//             {apiCategories.map((cat, idx) => (
//               <Link
//                 key={cat.id}
//                 to={categoryPath(cat.slug)}
//                 className="popular-cat-bubble"
//               >
//                 <span
//                   className="popular-cat-bubble__circle"
//                   style={{ background: POP_PASTELS[idx % POP_PASTELS.length] }}
//                 >
//                   <Icon name={getCatIconName(cat)} size={26} />
//                 </span>
//                 <span className="popular-cat-bubble__label">{cat.nom}</span>
//               </Link>
//             ))}
//           </div>
//         )}
//       </section>

//       {/* 5. Bannières Vendeur Pro & Parrainage */}
//       <section className="home-section cta-banners" aria-label="Vendeur Pro et Parrainage">
//         <div className="cta-banner cta-banner--pro">
//           <div className="cta-banner__content">
//             <span className="cta-banner__pill">
//               <Icon name="workspace_premium" size={14} /> Vendeur Pro
//             </span>
//             <h3 className="cta-banner__title">Votre boutique en ligne, prête en 10 minutes.</h3>
//             <p className="cta-banner__desc">
//               Importez jusqu&apos;à 500 produits, suivez vos ventes, créez vos codes promo.
//             </p>
//             <Link to="/vendeur-pro" className="cta-banner__btn cta-banner__btn--white">
//               Ouvrir ma boutique
//             </Link>
//           </div>
//         </div>

//         <div className="cta-banner cta-banner--referral">
//           <div className="cta-banner__content">
//             <span className="cta-banner__eyebrow">PARRAINAGE</span>
//             <h3 className="cta-banner__title">Invitez un ami, gagnez tous les deux.</h3>
//             <p className="cta-banner__desc">
//               Un bonus pour vous deux à son premier achat.
//             </p>
//             <Link to="/parrainage" className="cta-banner__btn cta-banner__btn--violet">
//               Obtenir mon code
//             </Link>
//           </div>
//           <div className="cta-banner__gift" aria-hidden="true">
//             <Icon name="card_giftcard" size={34} />
//           </div>
//         </div>
//       </section>

//       {/* 6. Recommandé pour vous */}
//       <main className="home-section home-main">
//         <div className="home-main__header">
//           <div>
//             <h2 className="t-h2">Recommandé pour vous</h2>
//             <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//               Annonces récentes, vendeurs bien notés
//             </p>
//           </div>

//           <div className="home-filters" role="tablist" aria-label="Filtres rapides">
//             {isLoadingCats && <span className="t-petit">Chargement...</span>}
//             {quickFilters.map((f) => (
//               <button
//                 key={f.id}
//                 type="button"
//                 role="tab"
//                 aria-selected={activeFilter === f.id}
//                 className={`home-filter-btn ${activeFilter === f.id ? 'is-active' : ''}`}
//                 onClick={() => setActiveFilter(f.id)}
//               >
//                 {f.label}
//               </button>
//             ))}
//           </div>
//         </div>

//         {isLoading && (
//           <div className="home-state">
//             <Icon name="loader" />
//             <span>Chargement des annonces...</span>
//           </div>
//         )}

//         {isError && (
//           <div className="home-state home-state--error">
//             <p>Impossible de charger les annonces pour le moment.</p>
//             <Button type="button" onClick={() => window.location.reload()}>
//               Réessayer
//             </Button>
//           </div>
//         )}

//         {!isLoading && !isError && filteredAnnonces.length === 0 && (
//           <div className="home-state">
//             <p>Aucune annonce disponible pour le moment.</p>
//           </div>
//         )}

//         {!isLoading && !isError && filteredAnnonces.length > 0 && (
//           <>
//             <div className="annonces-grid">
//               {filteredAnnonces.map((annonce) => (
//                 <AnnonceCard key={annonce.id} annonce={annonce} />
//               ))}
//             </div>

//             {page < totalPages && (
//               <div className="home-more">
//                 <button
//                   type="button"
//                   className="see-more-btn"
//                   onClick={() => setPage((p) => p + 1)}
//                 >
//                   Voir plus d&apos;annonces
//                 </button>
//               </div>
//             )}

//             {totalPages > 1 && (
//               <nav className="home-pagination" aria-label="Pagination">
//                 <Button
//                   type="button"
//                   disabled={page <= 1}
//                   onClick={() => setPage((p) => Math.max(1, p - 1))}
//                 >
//                   <Icon name="chevron_left" /> Précédent
//                 </Button>
//                 <span>Page {page} / {totalPages}</span>
//                 <Button
//                   type="button"
//                   disabled={page >= totalPages}
//                   onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
//                 >
//                   Suivant <Icon name="chevron_right" />
//                 </Button>
//               </nav>
//             )}
//           </>
//         )}
//       </main>

//       {/* 7. Boutiques Pro à suivre */}
//       <section className="home-section shops-section" aria-label="Boutiques Pro à suivre">
//         <div className="home-section__header">
//           <h2 className="t-h2">Boutiques Pro à suivre</h2>
//           <Link to="/boutiques" className="section-action-link">
//             Toutes les boutiques →
//           </Link>
//         </div>

//         <div className="shops-grid">
//           {BOUTIQUES_PRO.map((shop) => {
//             const isFollowed = Boolean(followedShops[shop.id]);
//             return (
//               <article key={shop.id} className="shop-card">
//                 <div className="shop-card__banner" style={{ background: shop.accent }} />
//                 <div className="shop-card__body">
//                   <div className="shop-card__top">
//                     <span className="shop-card__avatar">{shop.initiales}</span>
//                     <span className="shop-card__badge">
//                       <Icon name="workspace_premium" size={12} /> Pro
//                     </span>
//                   </div>
//                   <h3 className="shop-card__title">{shop.nom}</h3>
//                   <p className="shop-card__meta">
//                     <Icon name="star" size={13} filled style={{ color: '#f59e0b' }} />{' '}
//                     <strong>{shop.note}</strong> · {shop.ville} · {shop.abonnes}
//                   </p>
//                   <div className="shop-card__previews">
//                     {shop.previews.map((ic, i) => (
//                       <div key={i} className="shop-card__preview-box">
//                         <Icon name={ic} size={22} />
//                       </div>
//                     ))}
//                   </div>
//                   <button
//                     type="button"
//                     className={`shop-card__btn ${isFollowed ? 'is-followed' : ''}`}
//                     onClick={() => toggleFollowShop(shop.id)}
//                   >
//                     <Icon name={isFollowed ? 'check' : 'person_add'} size={16} />
//                     <span>{isFollowed ? 'Boutique suivie' : 'Suivre la boutique'}</span>
//                   </button>
//                 </div>
//               </article>
//             );
//           })}
//         </div>
//       </section>
//     </div>
//   );
// }

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnnonces } from '../hooks/useAnnonces';
import { useCategories } from '../hooks/useCategories';
import { categoryPath } from '../config/navigation';
import CategoriesMenu from '../components/home/CategoriesMenu';
import HeroBanner from '../components/home/HeroBanner';
import AnnonceCard from '../components/home/AnnonceCard';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/Icon';

const REASSURANCE_ITEMS = [
  {
    id: 'protected',
    icon: 'verified_user',
    title: 'Paiement protégé',
    subtitle: 'Le vendeur est payé après réception',
    tone: 'violet',
  },
  {
    id: 'delivery-pay',
    icon: 'payments',
    title: 'Paiement à la livraison',
    subtitle: 'En espèces · Mobile Money bientôt',
    tone: 'gold',
  },
  {
    id: 'tracked',
    icon: 'local_shipping',
    title: 'Livraison suivie',
    subtitle: 'Colis scanné à chaque étape',
    tone: 'green',
  },
  {
    id: 'verified',
    icon: 'workspace_premium',
    title: 'Vendeurs vérifiés',
    subtitle: 'Identité contrôlée, avis réels',
    tone: 'amber',
  },
];

const POP_PASTELS = ['#ede9fe', '#fef3c7', '#dcfce7', '#dbeafe', '#ffedd5', '#f3e8ff', '#fce7f3', '#e0f2fe'];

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

const BOUTIQUES_PRO = [
  {
    id: 'te',
    initiales: 'TE',
    nom: 'Tech Express Akwa',
    note: '4,9',
    ville: 'Douala',
    abonnes: '1 240 abonnés',
    accent: '#3b2875',
    previews: ['smartphone', 'laptop_mac', 'watch'],
  },
  {
    id: 'md',
    initiales: 'MD',
    nom: 'Maison Déco Bastos',
    note: '4,7',
    ville: 'Yaoundé',
    abonnes: '860 abonnés',
    accent: '#f59e0b',
    previews: ['chair', 'kitchen', 'speaker'],
  },
  {
    id: 'sg',
    initiales: 'SG',
    nom: 'Son & Gaming Bonapriso',
    note: '4,8',
    ville: 'Douala',
    abonnes: '512 abonnés',
    accent: '#1f2937',
    previews: ['headphones', 'sports_esports', 'speaker'],
  },
  {
    id: 'bi',
    initiales: 'BI',
    nom: 'Bureau Info Pro',
    note: '4,6',
    ville: 'Bafoussam',
    abonnes: '305 abonnés',
    accent: '#15803d',
    previews: ['desktop_windows', 'devices', 'laptop_mac'],
  },
];

export default function Home() {
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState('tout');
  const [followedShops, setFollowedShops] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(5 * 3600 + 42 * 60 + 18);
  const parPage = 12;

  const { data, isLoading, isError, error } = useAnnonces({ page, par_page: parPage });
  const { data: categories, isLoading: isLoadingCats } = useCategories();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  // ✅ 1. Références stables (évite de recréer [] à chaque render)
  const displayAnnonces = useMemo(
    () => (Array.isArray(data?.data) ? data.data : []),
    [data],
  );
  const apiCategories = useMemo(
    () => (Array.isArray(categories) ? categories : []),
    [categories],
  );

  const totalPages = data?.pagination?.total_pages ?? 1;

  const flashAnnonces = useMemo(() => {
    const promos = displayAnnonces.filter(
      (a) => Boolean(a.promo_pourcentage) || Boolean(a.ancien_prix)
    );
    return (promos.length ? promos : displayAnnonces).slice(0, 6);
  }, [displayAnnonces]);

  const quickFilters = useMemo(() => {
    const fromApi = apiCategories.map((cat) => ({
      id: cat.slug || String(cat.id),
      label: cat.nom,
    }));
    return [{ id: 'tout', label: 'Tout' }, ...fromApi];
  }, [apiCategories]);

  const filteredAnnonces = useMemo(() => {
    if (activeFilter === 'tout') return displayAnnonces;
    return displayAnnonces.filter((a) => {
      const slug = (a.categorie_slug || a.categorie || '').toLowerCase();
      return slug.includes(activeFilter.toLowerCase());
    });
  }, [displayAnnonces, activeFilter]);

  const toggleFollowShop = (shopId) => {
    setFollowedShops((prev) => ({ ...prev, [shopId]: !prev[shopId] }));
  };

  if (isError) console.error('Erreur annonces :', error);

  return (
    <div className="site-wrap page home-page" style={{ paddingTop: '24px' }}>
      {/* 1. Ligne haute : Catégories (API) + HeroBanner + Cartes latérales */}
      <section className="home-top-grid" aria-label="Mise en avant">
        <div className="home-top-grid__cats">
          <CategoriesMenu />
        </div>

        <div className="home-top-grid__hero">
          <HeroBanner />
        </div>

        <div className="home-top-grid__side">
          <div className="promo-side-card promo-side-card--light">
            <span className="promo-side-card__tag">MAISON</span>
            <h3 className="promo-side-card__title">Salons &amp; déco</h3>
            <p className="promo-side-card__sub">jusqu&apos;à -30 %</p>
            <Link
              to={apiCategories[0]?.slug ? categoryPath(apiCategories[0].slug) : '/categories'}
              className="promo-side-card__link"
            >
              Découvrir →
            </Link>
          </div>

          <div className="promo-side-card promo-side-card--dark">
            <span className="promo-side-card__badge">02 h 14</span>
            <h3 className="promo-side-card__title">Enchère du jour</h3>
            <p className="promo-side-card__sub">Enceinte Beosound</p>
            <strong className="promo-side-card__price">110 000 FCFA</strong>
            <Link to="/encheres" className="promo-side-card__link promo-side-card__link--light">
              J&apos;en profite →
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Réassurance / paiement rapide sécurisé */}
      <section className="trust-strip panel" aria-label="Paiement groupé et livraison suivie">
        {REASSURANCE_ITEMS.map((item) => (
          <div key={item.id} className="trust-strip__item">
            <span className={`trust-strip__icon trust-strip__icon--${item.tone}`}>
              <Icon name={item.icon} size={20} />
            </span>
            <div>
              <strong className="trust-strip__title">{item.title}</strong>
              <p className="trust-strip__desc">{item.subtitle}</p>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Ventes flash (bandeau jaune/orangé + compteur + grille 6 colonnes) */}
      <section className="home-section flash-section" aria-label="Ventes flash">
        <div className="flash-banner">
          <div className="flash-banner__left">
            <span className="flash-banner__title">
              <Icon name="bolt" filled size={20} /> Ventes flash
            </span>
            <span className="flash-banner__label">Se termine dans</span>
            <span className="flash-banner__clock" aria-live="polite">
              <kbd>{hrs}</kbd>:<kbd>{mins}</kbd>:<kbd>{secs}</kbd>
            </span>
          </div>

          <Link to="/ventes-flash" className="flash-banner__link">
            Tout voir →
          </Link>
        </div>

        {flashAnnonces.length > 0 && (
          <div className="annonces-grid flash-grid">
            {flashAnnonces.map((annonce) => (
              <AnnonceCard key={`flash-${annonce.id}`} annonce={annonce} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Catégories populaires (cercles pastel issues de l'API) */}
      <section className="home-section popular-cats-section" aria-label="Catégories populaires">
        <div className="home-section__header">
          <h2 className="t-h2">Catégories populaires</h2>
          <Link to="/categories" className="section-action-link">
            Toutes les catégories →
          </Link>
        </div>

        {isLoadingCats ? (
          <div className="popular-cats-row">
            {[...Array(6)].map((_, idx) => (
              <div key={idx} className="popular-cat-bubble">
                <div className="skeleton popular-cat-bubble__circle" />
                <div className="skeleton" style={{ width: '70px', height: '12px', marginTop: '8px' }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="popular-cats-row">
            {apiCategories.map((cat, idx) => (
              <Link
                key={cat.id}
                to={categoryPath(cat.slug)}
                className="popular-cat-bubble"
              >
                <span
                  className="popular-cat-bubble__circle"
                  style={{ background: POP_PASTELS[idx % POP_PASTELS.length] }}
                >
                  <Icon name={getCatIconName(cat)} size={26} />
                </span>
                <span className="popular-cat-bubble__label">{cat.nom}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. Bannières Vendeur Pro & Parrainage */}
      <section className="home-section cta-banners" aria-label="Vendeur Pro et Parrainage">
        <div className="cta-banner cta-banner--pro">
          <div className="cta-banner__content">
            <span className="cta-banner__pill">
              <Icon name="workspace_premium" size={14} /> Vendeur Pro
            </span>
            <h3 className="cta-banner__title">Votre boutique en ligne, prête en 10 minutes.</h3>
            <p className="cta-banner__desc">
              Importez jusqu&apos;à 500 produits, suivez vos ventes, créez vos codes promo.
            </p>
            <Link to="/vendeur-pro" className="cta-banner__btn cta-banner__btn--white">
              Ouvrir ma boutique
            </Link>
          </div>
        </div>

        <div className="cta-banner cta-banner--referral">
          <div className="cta-banner__content">
            <span className="cta-banner__eyebrow">PARRAINAGE</span>
            <h3 className="cta-banner__title">Invitez un ami, gagnez tous les deux.</h3>
            <p className="cta-banner__desc">
              Un bonus pour vous deux à son premier achat.
            </p>
            <Link to="/parrainage" className="cta-banner__btn cta-banner__btn--violet">
              Obtenir mon code
            </Link>
          </div>
          <div className="cta-banner__gift" aria-hidden="true">
            <Icon name="card_giftcard" size={34} />
          </div>
        </div>
      </section>

      {/* 6. Recommandé pour vous */}
      <main className="home-section home-main">
        <div className="home-main__header">
          <div>
            <h2 className="t-h2">Recommandé pour vous</h2>
            <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
              Annonces récentes, vendeurs bien notés
            </p>
          </div>

          <div className="home-filters" role="tablist" aria-label="Filtres rapides">
            {isLoadingCats && <span className="t-petit">Chargement...</span>}
            {quickFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === f.id}
                className={`home-filter-btn ${activeFilter === f.id ? 'is-active' : ''}`}
                onClick={() => setActiveFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading && (
          <div className="home-state">
            <Icon name="loader" />
            <span>Chargement des annonces...</span>
          </div>
        )}

        {isError && (
          <div className="home-state home-state--error">
            <p>Impossible de charger les annonces pour le moment.</p>
            <Button type="button" onClick={() => window.location.reload()}>
              Réessayer
            </Button>
          </div>
        )}

        {!isLoading && !isError && filteredAnnonces.length === 0 && (
          <div className="home-state">
            <p>Aucune annonce disponible pour le moment.</p>
          </div>
        )}

        {!isLoading && !isError && filteredAnnonces.length > 0 && (
          <>
            <div className="annonces-grid">
              {filteredAnnonces.map((annonce) => (
                <AnnonceCard key={annonce.id} annonce={annonce} />
              ))}
            </div>

            {page < totalPages && (
              <div className="home-more">
                <button
                  type="button"
                  className="see-more-btn"
                  onClick={() => setPage((p) => p + 1)}
                >
                  Voir plus d&apos;annonces
                </button>
              </div>
            )}

            {totalPages > 1 && (
              <nav className="home-pagination" aria-label="Pagination">
                <Button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <Icon name="chevron_left" /> Précédent
                </Button>
                <span>Page {page} / {totalPages}</span>
                <Button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Suivant <Icon name="chevron_right" />
                </Button>
              </nav>
            )}
          </>
        )}
      </main>

      {/* 7. Boutiques Pro à suivre */}
      <section className="home-section shops-section" aria-label="Boutiques Pro à suivre">
        <div className="home-section__header">
          <h2 className="t-h2">Boutiques Pro à suivre</h2>
          <Link to="/boutiques" className="section-action-link">
            Toutes les boutiques →
          </Link>
        </div>

        <div className="shops-grid">
          {BOUTIQUES_PRO.map((shop) => {
            const isFollowed = Boolean(followedShops[shop.id]);
            return (
              <article key={shop.id} className="shop-card">
                <div className="shop-card__banner" style={{ background: shop.accent }} />
                <div className="shop-card__body">
                  <div className="shop-card__top">
                    <span className="shop-card__avatar">{shop.initiales}</span>
                    <span className="shop-card__badge">
                      <Icon name="workspace_premium" size={12} /> Pro
                    </span>
                  </div>
                  <h3 className="shop-card__title">{shop.nom}</h3>
                  <p className="shop-card__meta">
                    <Icon name="star" size={13} filled style={{ color: '#f59e0b' }} />{' '}
                    <strong>{shop.note}</strong> · {shop.ville} · {shop.abonnes}
                  </p>
                  <div className="shop-card__previews">
                    {shop.previews.map((ic, i) => (
                      <div key={i} className="shop-card__preview-box">
                        <Icon name={ic} size={22} />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={`shop-card__btn ${isFollowed ? 'is-followed' : ''}`}
                    onClick={() => toggleFollowShop(shop.id)}
                  >
                    <Icon name={isFollowed ? 'check' : 'person_add'} size={16} />
                    <span>{isFollowed ? 'Boutique suivie' : 'Suivre la boutique'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}