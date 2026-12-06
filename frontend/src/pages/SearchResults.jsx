


// // src/pages/SearchResults.jsx — Liste des annonces + filtres (D-031). L'URL est la source de vérité (partageable, bouton retour OK).
// import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// import { Link, useParams, useSearchParams } from 'react-router-dom';
// import { useAnnonces } from '../hooks/useAnnonces';
// import { useCategories } from '../hooks/useCategories';
// import { useDebounce } from '../hooks/useDebounce';
// import { Icon, Spinner } from '../components/ui';
// import AnnonceCard from '../components/annonce/AnnonceCard';
// import { formatFcfa } from '../utils/checkout';

// const PAR_PAGE = 20;
// const SORTS = [
//   { value: 'recent', label: 'Plus récentes' },
//   { value: 'prix_asc', label: 'Prix croissant' },
//   { value: 'prix_desc', label: 'Prix décroissant' },
// ];
// const QUARTIERS = ['Akwa', 'Bonapriso', 'Makepe', 'Bépanda', 'Bonamoussadi', 'Deido'];
// const PRIX_MAX = 1_000_000;

// const flatten = (raw) => {
//   const list = Array.isArray(raw) ? raw : raw?.data ?? [];
//   return list.flatMap((c) => [c, ...(Array.isArray(c.sous_categories) ? c.sous_categories : [])]);
// };

// export default function SearchResults() {
//   const { slug } = useParams();
//   const [sp, setSp] = useSearchParams();
//   const [drawer, setDrawer] = useState(false);

//   const f = {
//     q: sp.get('q') || '',
//     categorie_id: sp.get('categorie_id') || '',
//     prix_min: sp.get('prix_min') || '',
//     prix_max: sp.get('prix_max') || '',
//     ville: sp.get('ville') || '',
//     quartier: sp.get('quartier') || '',
//     etat: sp.get('etat') || '',
//     type_vente: sp.get('type_vente') || '',
//     tri: sp.get('tri') || 'recent',
//     vue: sp.get('vue') || 'grille',
//     page: Math.max(1, parseInt(sp.get('page') || '1', 10)),
//   };

//   const update = useCallback((patch) => {
//     const next = new URLSearchParams(sp);
//     Object.entries(patch).forEach(([k, v]) => (v === '' || v == null ? next.delete(k) : next.set(k, v)));
//     if (!('page' in patch)) next.delete('page'); // tout changement de filtre revient à la page 1
//     setSp(next, { replace: true });
//   }, [sp, setSp]);

//   // Les prix sont appliqués après une courte pause pour ne pas relancer la requête à chaque frappe.
//   const [prix, setPrix] = useState({ min: f.prix_min, max: f.prix_max });
//   const dMin = useDebounce(prix.min, 500);
//   const dMax = useDebounce(prix.max, 500);
//   const applied = useRef({ min: f.prix_min, max: f.prix_max });
//   useEffect(() => {
//     if (dMin === applied.current.min && dMax === applied.current.max) return;
//     applied.current = { min: dMin, max: dMax };
//     update({ prix_min: dMin, prix_max: dMax });
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [dMin, dMax]);

//   const cats = useCategories();
//   const categories = useMemo(() => flatten(cats.data), [cats.data]);
//   const catFromSlug = categories.find((c) => c.slug === slug);
//   const categorieId = f.categorie_id || catFromSlug?.id || '';
//   const categorieActive = categories.find((c) => String(c.id) === String(categorieId));

//   const { data, isLoading, isError, isFetching } = useAnnonces({
//     q: f.q || undefined,
//     categorie_id: categorieId || undefined,
//     prix_min: f.prix_min || undefined,
//     prix_max: f.prix_max || undefined,
//     ville: f.ville || undefined,
//     quartier: f.quartier || undefined,
//     etat: f.etat || undefined,
//     type_vente: f.type_vente || undefined,
//     tri: f.tri,
//     page: f.page,
//     par_page: PAR_PAGE,
//   });

//   // Filet de sécurité : si le backend ignore un paramètre, on filtre/trie quand même la page reçue.
//   // ✅ ajout de `categorieId` et `f.q` dans les dépendances
//   const annonces = useMemo(() => {
//     let list = Array.isArray(data?.data) ? [...data.data] : [];
//     const lc = (s) => String(s || '').toLowerCase();
//     if (f.prix_min) list = list.filter((a) => Number(a.prix) >= Number(f.prix_min));
//     if (f.prix_max) list = list.filter((a) => Number(a.prix) <= Number(f.prix_max));
//     if (f.etat) list = list.filter((a) => a.etat === f.etat);
//     if (categorieId) list = list.filter((a) => String(a.categorie_id) === String(categorieId));
//     if (f.q) list = list.filter((a) => `${a.titre} ${a.description}`.toLowerCase().includes(f.q.toLowerCase()));
//     if (f.type_vente) list = list.filter((a) => a.type_vente === f.type_vente);
//     if (f.ville) list = list.filter((a) => lc(a.ville).includes(lc(f.ville)));
//     if (f.quartier) list = list.filter((a) => lc(a.quartier).includes(lc(f.quartier)));
//     if (f.tri === 'prix_asc') list.sort((a, b) => Number(a.prix) - Number(b.prix));
//     if (f.tri === 'prix_desc') list.sort((a, b) => Number(b.prix) - Number(a.prix));
//     return list;
//   }, [data, f.prix_min, f.prix_max, f.etat, f.type_vente, f.ville, f.quartier, f.tri, f.q, categorieId]);

//   const pagination = data?.pagination;
//   const total = pagination?.total ?? annonces.length;
//   const totalPages = pagination?.total_pages ?? 1;

//   // ✅ Handler stable, hors du tableau `chips`, pour ne plus lire la ref pendant le render
//   const clearPrix = useCallback(() => {
//     setPrix({ min: '', max: '' });
//     applied.current = { min: '', max: '' };
//     update({ prix_min: '', prix_max: '' });
//   }, [update]);

//   const chips = [
//     (f.prix_min || f.prix_max) && {
//       k: 'prix',
//       label: `${f.prix_min ? formatFcfa(f.prix_min).replace(' FCFA', '') : '0'} – ${f.prix_max ? formatFcfa(f.prix_max) : 'et plus'}`,
//       clear: clearPrix,
//     },
//     (f.ville || f.quartier) && { k: 'lieu', label: [f.quartier, f.ville].filter(Boolean).join(', '), clear: () => update({ ville: '', quartier: '' }) },
//     f.etat && { k: 'etat', label: f.etat === 'neuf' ? 'Neuf' : 'Occasion', clear: () => update({ etat: '' }) },
//     f.type_vente && { k: 'tv', label: f.type_vente === 'enchere' ? 'Enchères' : 'Prix fixe', clear: () => update({ type_vente: '' }) },
//   ].filter(Boolean);

//   // ✅ `reset` délègue à `clearPrix` pour éviter d'écrire dans la ref dans une autre closure de render
//   const reset = useCallback(() => {
//     clearPrix();
//     setSp(f.q ? { q: f.q } : {}, { replace: true });
//   }, [clearPrix, f.q, setSp]);

//   const titre = f.q ? `Résultats pour « ${f.q} »` : categorieActive?.nom || 'Toutes les annonces';

//   const Filters = (
//     <div className="sr-filters">
//       <div className="sr-filters__head">
//         <h2>Filtres</h2>
//         <button type="button" className="tn-link" onClick={reset}>Réinitialiser</button>
//       </div>

//       {categories.length > 0 && (
//         <fieldset className="sr-group">
//           <legend>Catégorie</legend>
//           {categories.filter((c) => !c.parent_id).slice(0, 8).map((c) => (
//             <label key={c.id} className="sr-check">
//               <input type="checkbox" checked={String(categorieId) === String(c.id)} onChange={(e) => update({ categorie_id: e.target.checked ? c.id : '' })} />
//               <span>{c.nom}</span>
//             </label>
//           ))}
//         </fieldset>
//       )}

//       <fieldset className="sr-group">
//         <legend>Prix (FCFA)</legend>
//         <input
//           type="range" min="0" max={PRIX_MAX} step="5000" className="sr-range"
//           value={Math.min(Number(prix.max || PRIX_MAX), PRIX_MAX)}
//           onChange={(e) => setPrix((p) => ({ ...p, max: e.target.value === String(PRIX_MAX) ? '' : e.target.value }))}
//           aria-label="Prix maximum"
//         />
//         <div className="sr-prix">
//           <input inputMode="numeric" placeholder="Min" value={prix.min} onChange={(e) => setPrix((p) => ({ ...p, min: e.target.value.replace(/\D/g, '') }))} aria-label="Prix minimum" />
//           <span>–</span>
//           <input inputMode="numeric" placeholder="Max" value={prix.max} onChange={(e) => setPrix((p) => ({ ...p, max: e.target.value.replace(/\D/g, '') }))} aria-label="Prix maximum" />
//         </div>
//       </fieldset>

//       <fieldset className="sr-group">
//         <legend>Localisation</legend>
//         <label className="sr-field"><Icon name="location_on" size={18} />
//           <input value={f.ville} onChange={(e) => update({ ville: e.target.value })} placeholder="Ville (ex. Douala)" />
//         </label>
//         <div className="sr-pills">
//           {QUARTIERS.map((q) => (
//             <button key={q} type="button" aria-pressed={f.quartier === q} className="sr-pill" onClick={() => update({ quartier: f.quartier === q ? '' : q })}>{q}</button>
//           ))}
//         </div>
//       </fieldset>

//       <fieldset className="sr-group">
//         <legend>État</legend>
//         <div className="sr-seg">
//           {[['neuf', 'Neuf'], ['occasion', 'Occasion']].map(([v, l]) => (
//             <button key={v} type="button" aria-pressed={f.etat === v} className="sr-pill sr-pill--lg" onClick={() => update({ etat: f.etat === v ? '' : v })}>{l}</button>
//           ))}
//         </div>
//       </fieldset>

//       <fieldset className="sr-group">
//         <legend>Type de vente</legend>
//         {[['fixe', 'Prix fixe'], ['enchere', 'Enchères']].map(([v, l]) => (
//           <label key={v} className="sr-check">
//             <input type="checkbox" checked={f.type_vente === v} onChange={(e) => update({ type_vente: e.target.checked ? v : '' })} />
//             <span>{l}</span>
//           </label>
//         ))}
//       </fieldset>

//       <Link to={`/recherche-carte?${sp.toString()}`} className="tn-btn-outline sr-map"><Icon name="map" size={18} /> Voir sur la carte</Link>
//     </div>
//   );

//   return (
//     <div className="site-wrap page sr">
//       <nav className="sr-crumb" aria-label="Fil d’Ariane">
//         <Link to="/">Accueil</Link><Icon name="chevron_right" size={16} /><span aria-current="page">{categorieActive?.nom || (f.q ? 'Recherche' : 'Annonces')}</span>
//       </nav>

//       <div className="sr-layout">
//         <aside className="sr-side" aria-label="Filtres">{Filters}</aside>

//         <section className="sr-main" aria-live="polite">
//           <header className="sr-head">
//             <div>
//               <h1>{titre}</h1>
//               <p>{isLoading ? 'Recherche…' : `${new Intl.NumberFormat('fr-FR').format(total)} annonce${total > 1 ? 's' : ''}${totalPages > 1 ? ` · page ${f.page} sur ${totalPages}` : ''}`}</p>
//             </div>
//             <div className="sr-tools">
//               <button type="button" className="tn-btn-outline sr-open" onClick={() => setDrawer(true)}><Icon name="tune" size={18} /> Filtres{chips.length ? ` (${chips.length})` : ''}</button>
//               <label className="sr-sort"><span>Trier par</span>
//                 <select value={f.tri} onChange={(e) => update({ tri: e.target.value })}>
//                   {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
//                 </select>
//               </label>
//               <div className="sr-view" role="group" aria-label="Affichage">
//                 <button type="button" aria-pressed={f.vue === 'grille'} aria-label="Grille" onClick={() => update({ vue: 'grille' }, )}><Icon name="grid_view" size={20} /></button>
//                 <button type="button" aria-pressed={f.vue === 'liste'} aria-label="Liste" onClick={() => update({ vue: 'liste' })}><Icon name="view_list" size={20} /></button>
//               </div>
//             </div>
//           </header>

//           {chips.length > 0 && (
//             <ul className="sr-chips" aria-label="Filtres actifs">
//               {chips.map((c) => (
//                 <li key={c.k}><button type="button" onClick={c.clear}>{c.label} <Icon name="close" size={16} label="Retirer ce filtre" /></button></li>
//               ))}
//             </ul>
//           )}

//           {isLoading ? (
//             <div className="sr-state"><Spinner /> Recherche en cours…</div>
//           ) : isError ? (
//             <div className="sr-state"><Icon name="cloud_off" size={40} /><p>La recherche n’a pas abouti. Vérifiez votre connexion puis réessayez.</p></div>
//           ) : annonces.length === 0 ? (
//             <div className="sr-state">
//               <Icon name="search_off" size={44} />
//               <p><strong>Aucune annonce ne correspond.</strong></p>
//               <p>Élargissez la fourchette de prix ou retirez un filtre.</p>
//               {(chips.length > 0 || f.q) && <button type="button" className="tn-btn-outline" onClick={reset}>Réinitialiser les filtres</button>}
//             </div>
//           ) : (
//             <div className={`sr-grid${f.vue === 'liste' ? ' is-list' : ''}${isFetching ? ' is-busy' : ''}`}>
//               {annonces.map((a) => <AnnonceCard key={a.id} annonce={a} layout={f.vue === 'liste' ? 'list' : 'grid'} />)}
//             </div>
//           )}

//           {totalPages > 1 && <Pager page={f.page} total={totalPages} onChange={(p) => { update({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
//         </section>
//       </div>

//       {drawer && (
//         <div className="sr-drawer" role="dialog" aria-modal="true" aria-label="Filtres">
//           <button type="button" className="sr-drawer__scrim" aria-label="Fermer" onClick={() => setDrawer(false)} />
//           <div className="sr-drawer__panel">
//             <button type="button" className="sr-drawer__close" aria-label="Fermer" onClick={() => setDrawer(false)}><Icon name="close" /></button>
//             {Filters}
//             <button type="button" className="sr-drawer__apply" onClick={() => setDrawer(false)}>Voir les {new Intl.NumberFormat('fr-FR').format(total)} résultats</button>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// function Pager({ page, total, onChange }) {
//   const pages = [];
//   const push = (p) => pages.push(p);
//   push(1);
//   if (page > 3) push('…a');
//   for (let p = Math.max(2, page - 1); p <= Math.min(total - 1, page + 1); p++) push(p);
//   if (page < total - 2) push('…b');
//   if (total > 1) push(total);
//   return (
//     <nav className="sr-pager" aria-label="Pagination">
//       <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Page précédente"><Icon name="chevron_left" /></button>
//       {pages.map((p) => typeof p === 'string'
//         ? <span key={p}>…</span>
//         : <button key={p} type="button" aria-current={p === page ? 'page' : undefined} className={p === page ? 'is-current' : ''} onClick={() => onChange(p)}>{p}</button>)}
//       <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label="Page suivante"><Icon name="chevron_right" /></button>
//     </nav>
//   );
// }


// src/pages/SearchResults.jsx — Liste des annonces + filtres (D-031). L'URL est la source de vérité (partageable, bouton retour OK).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAnnonces } from '../hooks/useAnnonces';
import { useCategories } from '../hooks/useCategories';
import { useDebounce } from '../hooks/useDebounce';
import { Icon, Spinner } from '../components/ui';
import AnnonceCard from '../components/annonce/AnnonceCard';
import { formatFcfa } from '../utils/checkout';

const PAR_PAGE = 20;
const SORTS = [
  { value: 'recent', label: 'Plus récentes' },
  { value: 'prix_asc', label: 'Prix croissant' },
  { value: 'prix_desc', label: 'Prix décroissant' },
];
const QUARTIERS = ['Akwa', 'Bonapriso', 'Makepe', 'Bépanda', 'Bonamoussadi', 'Deido'];
const PRIX_MAX = 1_000_000;

const flatten = (raw) => {
  const list = Array.isArray(raw) ? raw : raw?.data ?? [];
  return list.flatMap((c) => [c, ...(Array.isArray(c.sous_categories) ? c.sous_categories : [])]);
};

export default function SearchResults() {
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const [drawer, setDrawer] = useState(false);

  const f = {
    q: sp.get('q') || '',
    categorie_id: sp.get('categorie_id') || '',
    prix_min: sp.get('prix_min') || '',
    prix_max: sp.get('prix_max') || '',
    ville: sp.get('ville') || '',
    quartier: sp.get('quartier') || '',
    etat: sp.get('etat') || '',
    type_vente: sp.get('type_vente') || '',
    tri: sp.get('tri') || 'recent',
    vue: sp.get('vue') || 'grille',
    page: Math.max(1, parseInt(sp.get('page') || '1', 10)),
  };

  const update = useCallback((patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v === '' || v == null ? next.delete(k) : next.set(k, v)));
    if (!('page' in patch)) next.delete('page'); // tout changement de filtre revient à la page 1
    setSp(next, { replace: true });
  }, [sp, setSp]);

  // Les prix sont appliqués après une courte pause pour ne pas relancer la requête à chaque frappe.
  const [prix, setPrix] = useState({ min: f.prix_min, max: f.prix_max });
  const dMin = useDebounce(prix.min, 500);
  const dMax = useDebounce(prix.max, 500);

  // ✅ Plus de ref/state `applied` : on compare directement à l'URL (source de vérité)
  useEffect(() => {
    if (dMin === f.prix_min && dMax === f.prix_max) return;
    update({
      prix_min: dMin,
      prix_max: dMax,
    });
  }, [dMin, dMax, f.prix_min, f.prix_max, update]);

  const cats = useCategories();
  const categories = useMemo(() => flatten(cats.data), [cats.data]);
  const catFromSlug = categories.find((c) => c.slug === slug);
  const categorieId = f.categorie_id || catFromSlug?.id || '';
  const categorieActive = categories.find((c) => String(c.id) === String(categorieId));

  const { data, isLoading, isError, isFetching } = useAnnonces({
    q: f.q || undefined,
    categorie_id: categorieId || undefined,
    prix_min: f.prix_min || undefined,
    prix_max: f.prix_max || undefined,
    ville: f.ville || undefined,
    quartier: f.quartier || undefined,
    etat: f.etat || undefined,
    type_vente: f.type_vente || undefined,
    tri: f.tri,
    page: f.page,
    par_page: PAR_PAGE,
  });

  // Filet de sécurité : si le backend ignore un paramètre, on filtre/trie quand même la page reçue.
  const annonces = useMemo(() => {
    let list = Array.isArray(data?.data) ? [...data.data] : [];
    const lc = (s) => String(s || '').toLowerCase();
    if (f.prix_min) list = list.filter((a) => Number(a.prix) >= Number(f.prix_min));
    if (f.prix_max) list = list.filter((a) => Number(a.prix) <= Number(f.prix_max));
    if (f.etat) list = list.filter((a) => a.etat === f.etat);
    if (categorieId) list = list.filter((a) => String(a.categorie_id) === String(categorieId));
    if (f.q) list = list.filter((a) => `${a.titre} ${a.description}`.toLowerCase().includes(f.q.toLowerCase()));
    if (f.type_vente) list = list.filter((a) => a.type_vente === f.type_vente);
    if (f.ville) list = list.filter((a) => lc(a.ville).includes(lc(f.ville)));
    if (f.quartier) list = list.filter((a) => lc(a.quartier).includes(lc(f.quartier)));
    if (f.tri === 'prix_asc') list.sort((a, b) => Number(a.prix) - Number(b.prix));
    if (f.tri === 'prix_desc') list.sort((a, b) => Number(b.prix) - Number(a.prix));
    return list;
  }, [data, f.prix_min, f.prix_max, f.etat, f.type_vente, f.ville, f.quartier, f.tri, f.q, categorieId]);

  const pagination = data?.pagination;
  const total = pagination?.total ?? annonces.length;
  const totalPages = pagination?.total_pages ?? 1;

  // ✅ Plus de ref/state `applied` : on remet juste les prix à zéro
  const clearPrix = useCallback(() => {
    setPrix({ min: '', max: '' });
    update({ prix_min: '', prix_max: '' });
  }, [update]);

  const chips = [
    (f.prix_min || f.prix_max) && {
      k: 'prix',
      label: `${f.prix_min ? formatFcfa(f.prix_min).replace(' FCFA', '') : '0'} – ${f.prix_max ? formatFcfa(f.prix_max) : 'et plus'}`,
      clear: clearPrix,
    },
    (f.ville || f.quartier) && { k: 'lieu', label: [f.quartier, f.ville].filter(Boolean).join(', '), clear: () => update({ ville: '', quartier: '' }) },
    f.etat && { k: 'etat', label: f.etat === 'neuf' ? 'Neuf' : 'Occasion', clear: () => update({ etat: '' }) },
    f.type_vente && { k: 'tv', label: f.type_vente === 'enchere' ? 'Enchères' : 'Prix fixe', clear: () => update({ type_vente: '' }) },
  ].filter(Boolean);

  // ✅ `reset` délègue à `clearPrix` (stable)
  const reset = useCallback(() => {
    clearPrix();
    setSp(f.q ? { q: f.q } : {}, { replace: true });
  }, [clearPrix, f.q, setSp]);

  const titre = f.q ? `Résultats pour « ${f.q} »` : categorieActive?.nom || 'Toutes les annonces';

  const Filters = (
    <div className="sr-filters">
      <div className="sr-filters__head">
        <h2>Filtres</h2>
        <button type="button" className="tn-link" onClick={reset}>Réinitialiser</button>
      </div>

      {categories.length > 0 && (
        <fieldset className="sr-group">
          <legend>Catégorie</legend>
          {categories.filter((c) => !c.parent_id).slice(0, 8).map((c) => (
            <label key={c.id} className="sr-check">
              <input type="checkbox" checked={String(categorieId) === String(c.id)} onChange={(e) => update({ categorie_id: e.target.checked ? c.id : '' })} />
              <span>{c.nom}</span>
            </label>
          ))}
        </fieldset>
      )}

      <fieldset className="sr-group">
        <legend>Prix (FCFA)</legend>
        <input
          type="range" min="0" max={PRIX_MAX} step="5000" className="sr-range"
          value={Math.min(Number(prix.max || PRIX_MAX), PRIX_MAX)}
          onChange={(e) => setPrix((p) => ({ ...p, max: e.target.value === String(PRIX_MAX) ? '' : e.target.value }))}
          aria-label="Prix maximum"
        />
        <div className="sr-prix">
          <input inputMode="numeric" placeholder="Min" value={prix.min} onChange={(e) => setPrix((p) => ({ ...p, min: e.target.value.replace(/\D/g, '') }))} aria-label="Prix minimum" />
          <span>–</span>
          <input inputMode="numeric" placeholder="Max" value={prix.max} onChange={(e) => setPrix((p) => ({ ...p, max: e.target.value.replace(/\D/g, '') }))} aria-label="Prix maximum" />
        </div>
      </fieldset>

      <fieldset className="sr-group">
        <legend>Localisation</legend>
        <label className="sr-field"><Icon name="location_on" size={18} />
          <input value={f.ville} onChange={(e) => update({ ville: e.target.value })} placeholder="Ville (ex. Douala)" />
        </label>
        <div className="sr-pills">
          {QUARTIERS.map((q) => (
            <button key={q} type="button" aria-pressed={f.quartier === q} className="sr-pill" onClick={() => update({ quartier: f.quartier === q ? '' : q })}>{q}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="sr-group">
        <legend>État</legend>
        <div className="sr-seg">
          {[['neuf', 'Neuf'], ['occasion', 'Occasion']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={f.etat === v} className="sr-pill sr-pill--lg" onClick={() => update({ etat: f.etat === v ? '' : v })}>{l}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="sr-group">
        <legend>Type de vente</legend>
        {[['fixe', 'Prix fixe'], ['enchere', 'Enchères']].map(([v, l]) => (
          <label key={v} className="sr-check">
            <input type="checkbox" checked={f.type_vente === v} onChange={(e) => update({ type_vente: e.target.checked ? v : '' })} />
            <span>{l}</span>
          </label>
        ))}
      </fieldset>

      <Link to={`/recherche-carte?${sp.toString()}`} className="tn-btn-outline sr-map"><Icon name="map" size={18} /> Voir sur la carte</Link>
    </div>
  );

  return (
    <div className="site-wrap page sr">
      <nav className="sr-crumb" aria-label="Fil d’Ariane">
        <Link to="/">Accueil</Link><Icon name="chevron_right" size={16} /><span aria-current="page">{categorieActive?.nom || (f.q ? 'Recherche' : 'Annonces')}</span>
      </nav>

      <div className="sr-layout">
        <aside className="sr-side" aria-label="Filtres">{Filters}</aside>

        <section className="sr-main" aria-live="polite">
          <header className="sr-head">
            <div>
              <h1>{titre}</h1>
              <p>{isLoading ? 'Recherche…' : `${new Intl.NumberFormat('fr-FR').format(total)} annonce${total > 1 ? 's' : ''}${totalPages > 1 ? ` · page ${f.page} sur ${totalPages}` : ''}`}</p>
            </div>
            <div className="sr-tools">
              <button type="button" className="tn-btn-outline sr-open" onClick={() => setDrawer(true)}><Icon name="tune" size={18} /> Filtres{chips.length ? ` (${chips.length})` : ''}</button>
              <label className="sr-sort"><span>Trier par</span>
                <select value={f.tri} onChange={(e) => update({ tri: e.target.value })}>
                  {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
              <div className="sr-view" role="group" aria-label="Affichage">
                <button type="button" aria-pressed={f.vue === 'grille'} aria-label="Grille" onClick={() => update({ vue: 'grille' })}><Icon name="grid_view" size={20} /></button>
                <button type="button" aria-pressed={f.vue === 'liste'} aria-label="Liste" onClick={() => update({ vue: 'liste' })}><Icon name="view_list" size={20} /></button>
              </div>
            </div>
          </header>

          {chips.length > 0 && (
            <ul className="sr-chips" aria-label="Filtres actifs">
              {chips.map((c) => (
                <li key={c.k}><button type="button" onClick={c.clear}>{c.label} <Icon name="close" size={16} label="Retirer ce filtre" /></button></li>
              ))}
            </ul>
          )}

          {isLoading ? (
            <div className="sr-state"><Spinner /> Recherche en cours…</div>
          ) : isError ? (
            <div className="sr-state"><Icon name="cloud_off" size={40} /><p>La recherche n’a pas abouti. Vérifiez votre connexion puis réessayez.</p></div>
          ) : annonces.length === 0 ? (
            <div className="sr-state">
              <Icon name="search_off" size={44} />
              <p><strong>Aucune annonce ne correspond.</strong></p>
              <p>Élargissez la fourchette de prix ou retirez un filtre.</p>
              {(chips.length > 0 || f.q) && <button type="button" className="tn-btn-outline" onClick={reset}>Réinitialiser les filtres</button>}
            </div>
          ) : (
            <div className={`sr-grid${f.vue === 'liste' ? ' is-list' : ''}${isFetching ? ' is-busy' : ''}`}>
              {annonces.map((a) => <AnnonceCard key={a.id} annonce={a} layout={f.vue === 'liste' ? 'list' : 'grid'} />)}
            </div>
          )}

          {totalPages > 1 && <Pager page={f.page} total={totalPages} onChange={(p) => { update({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
        </section>
      </div>

      {drawer && (
        <div className="sr-drawer" role="dialog" aria-modal="true" aria-label="Filtres">
          <button type="button" className="sr-drawer__scrim" aria-label="Fermer" onClick={() => setDrawer(false)} />
          <div className="sr-drawer__panel">
            <button type="button" className="sr-drawer__close" aria-label="Fermer" onClick={() => setDrawer(false)}><Icon name="close" /></button>
            {Filters}
            <button type="button" className="sr-drawer__apply" onClick={() => setDrawer(false)}>Voir les {new Intl.NumberFormat('fr-FR').format(total)} résultats</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Pager({ page, total, onChange }) {
  const pages = [];
  const push = (p) => pages.push(p);
  push(1);
  if (page > 3) push('…a');
  for (let p = Math.max(2, page - 1); p <= Math.min(total - 1, page + 1); p++) push(p);
  if (page < total - 2) push('…b');
  if (total > 1) push(total);
  return (
    <nav className="sr-pager" aria-label="Pagination">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Page précédente"><Icon name="chevron_left" /></button>
      {pages.map((p) => typeof p === 'string'
        ? <span key={p}>…</span>
        : <button key={p} type="button" aria-current={p === page ? 'page' : undefined} className={p === page ? 'is-current' : ''} onClick={() => onChange(p)}>{p}</button>)}
      <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label="Page suivante"><Icon name="chevron_right" /></button>
    </nav>
  );
}