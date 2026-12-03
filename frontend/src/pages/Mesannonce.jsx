// import { useState } from 'react';
// import { Link } from 'react-router-dom';
// import { useMesAnnonces, useDeleteAnnonce, useTogglePauseAnnonce } from '../hooks/useMesAnnonce';
// import MesAnnoncesRow from '../components/annonce/MesAnnonceRow';
// import { Icon } from '../components/ui/Icon';

// export default function MesAnnonces() {
//   const { data: annonces, isLoading, isError } = useMesAnnonces();
//   const deleteMutation = useDeleteAnnonce();
//   const pauseMutation = useTogglePauseAnnonce();

//   const [activeTab, setActiveTab] = useState('toutes');

//   if (isLoading) {
//     return (
//       <div className="site-wrap page" style={{ padding: '48px', textAlign: 'center' }}>
//         <Icon name="loader" size={32} style={{ animation: 'spin 1s linear infinite' }} />
//         <p className="t-petit">Chargement de vos annonces...</p>
//       </div>
//     );
//   }

//   if (isError) {
//     return (
//       <div className="site-wrap page" style={{ padding: '48px', textAlign: 'center', color: 'var(--etat-erreur)' }}>
//         <Icon name="error" size={48} />
//         <h2 className="t-h3">Impossible de charger vos annonces.</h2>
//         <p className="t-petit">Vérifiez votre connexion ou reconnectez-vous.</p>
//       </div>
//     );
//   }

//   // ✅ L'API renvoie un tableau direct, on s'assure que c'est bien un array
//   const annoncesList = Array.isArray(annonces) ? annonces : (annonces?.data || []);

//   // Filtrage par onglet
//   const filteredAnnonces = annoncesList.filter((a) => {
//     if (activeTab === 'toutes') return true;
//     if (activeTab === 'actives') return a.statut === 'active';
//     if (activeTab === 'moderation') return a.statut === 'en_attente_moderation';
//     if (activeTab === 'en_pause') return a.statut === 'en_pause';
//     if (activeTab === 'vendues') return a.statut === 'vendue';
//     return true;
//   });

//   // Statistiques dynamiques
//   const nbActives = annoncesList.filter((a) => a.statut === 'active').length;
//   const nbModeration = annoncesList.filter((a) => a.statut === 'en_attente_moderation').length;
//   const nbVendues = annoncesList.filter((a) => a.statut === 'vendue').length;

//   return (
//     <div className="site-wrap page">
//       {/* En-tête */}
//       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
//         <div>
//           <p className="t-petit" style={{ color: 'var(--texte-secondaire)', marginBottom: '4px' }}>Mon compte &gt; Mes annonces</p>
//           <h1 className="t-h1">Mes annonces</h1>
//         </div>
//         <Link to="/publier" className="ui-btn ui-btn--primary">
//           <Icon name="add" /> Publier une annonce
//         </Link>
//       </div>

//       {/* Statistiques */}
//       <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
//         <div className="panel" style={{ padding: '20px' }}>
//           <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Annonces actives</span>
//           <div className="t-h2">{nbActives}</div>
//         </div>
//         <div className="panel" style={{ padding: '20px' }}>
//           <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>En attente de modération</span>
//           <div className="t-h2">{nbModeration}</div>
//         </div>
//         <div className="panel" style={{ padding: '20px' }}>
//           <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Ventes réalisées</span>
//           <div className="t-h2">{nbVendues}</div>
//         </div>
//         <div className="panel" style={{ padding: '20px' }}>
//           <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Total annonces</span>
//           <div className="t-h2">{annoncesList.length}</div>
//         </div>
//       </div>

//       {/* Tableau */}
//       <div className="panel" style={{ overflow: 'hidden' }}>
//         {/* Onglets */}
//         <div style={{ display: 'flex', gap: '24px', padding: '0 20px', borderBottom: '1px solid var(--neutre-200)', overflowX: 'auto' }}>
//           {[
//             { id: 'toutes', label: 'Toutes' },
//             { id: 'actives', label: 'Actives' },
//             { id: 'moderation', label: 'Modération' },
//             { id: 'en_pause', label: 'En Pause' },
//             { id: 'vendues', label: 'Vendues' },
//           ].map((tab) => (
//             <button
//               key={tab.id}
//               onClick={() => setActiveTab(tab.id)}
//               style={{
//                 padding: '16px 0',
//                 border: 'none',
//                 background: 'transparent',
//                 borderBottom: activeTab === tab.id ? '2px solid var(--marque-primaire)' : '2px solid transparent',
//                 fontWeight: activeTab === tab.id ? 700 : 500,
//                 color: activeTab === tab.id ? 'var(--marque-primaire)' : 'var(--texte-secondaire)',
//                 cursor: 'pointer',
//                 whiteSpace: 'nowrap',
//                 font: 'inherit',
//               }}
//             >
//               {tab.label}
//             </button>
//           ))}
//         </div>

//         {/* En-têtes */}
//         <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2.5fr) 1.5fr 1fr 1fr 120px', gap: '16px', padding: '12px 20px', background: 'var(--neutre-50)', fontWeight: 600, fontSize: '14px', color: 'var(--texte-secondaire)' }}>
//           <div>Annonce</div>
//           <div>Statut</div>
//           <div>Prix</div>
//           <div>Publiée le</div>
//           <div style={{ textAlign: 'right' }}>Actions</div>
//         </div>

//         {/* Lignes */}
//         {filteredAnnonces.length === 0 ? (
//           <div style={{ padding: '48px', textAlign: 'center', color: 'var(--texte-secondaire)' }}>
//             <Icon name="inventory_2" size={48} style={{ color: 'var(--neutre-300)' }} />
//             <p className="t-petit" style={{ marginTop: '12px' }}>Aucune annonce dans cette catégorie.</p>
//           </div>
//         ) : (
//           filteredAnnonces.map((annonce) => (
//             <MesAnnoncesRow
//               key={annonce.id}
//               annonce={annonce}
//               onPause={(id) => pauseMutation.mutate(id)}
//               onDelete={(id) => {
//                 if (window.confirm('Supprimer définitivement cette annonce ?')) {
//                   deleteMutation.mutate(id);
//                 }
//               }}
//             />
//           ))
//         )}
//       </div>
//     </div>
//   );
// }


import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMesAnnonces, useDeleteAnnonce, useTogglePauseAnnonce } from '../hooks/useMesAnnonce';
import MesAnnoncesRow from '../components/annonce/MesAnnonceRow';
import { Icon } from '../components/ui/Icon';

export default function MesAnnonces() {
  const { data: annonces, isLoading, isError } = useMesAnnonces();
  const deleteMutation = useDeleteAnnonce();
  const pauseMutation = useTogglePauseAnnonce();

  const [activeTab, setActiveTab] = useState('toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 6;

  const annoncesList = useMemo(
    () => (Array.isArray(annonces) ? annonces : (annonces?.data || [])),
    [annonces]
  );

  const counts = useMemo(() => {
    const byStatut = (statuts) =>
      annoncesList.filter((a) => statuts.includes((a.statut || '').toLowerCase())).length;

    return {
      toutes: annoncesList.length,
      actives: byStatut(['active', 'actif']),
      moderation: byStatut(['en_attente_moderation', 'en_attente', 'moderation']),
      en_pause: byStatut(['en_pause', 'pause']),
      rejetees: byStatut(['rejetee', 'rejetée', 'rejete']),
      vendues: byStatut(['vendue', 'vendu']),
      expirees: byStatut(['expiree', 'expirée', 'expire']),
    };
  }, [annoncesList]);

  const tabs = [
    { id: 'toutes', label: 'Toutes', count: counts.toutes },
    { id: 'actives', label: 'Actives', count: counts.actives },
    { id: 'moderation', label: 'En attente de modération', count: counts.moderation },
    { id: 'en_pause', label: 'En pause', count: counts.en_pause },
    { id: 'rejetees', label: 'Rejetées', count: counts.rejetees },
    { id: 'vendues', label: 'Vendues', count: counts.vendues },
    { id: 'expirees', label: 'Expirées', count: counts.expirees },
  ];

  const filteredAnnonces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return annoncesList.filter((a) => {
      const statut = (a.statut || '').toLowerCase();
      let matchTab = true;

      if (activeTab === 'actives') matchTab = ['active', 'actif'].includes(statut);
      else if (activeTab === 'moderation') matchTab = ['en_attente_moderation', 'en_attente', 'moderation'].includes(statut);
      else if (activeTab === 'en_pause') matchTab = ['en_pause', 'pause'].includes(statut);
      else if (activeTab === 'rejetees') matchTab = ['rejetee', 'rejetée', 'rejete'].includes(statut);
      else if (activeTab === 'vendues') matchTab = ['vendue', 'vendu'].includes(statut);
      else if (activeTab === 'expirees') matchTab = ['expiree', 'expirée', 'expire'].includes(statut);

      if (!matchTab) return false;
      if (!q) return true;

      const titre = (a.titre || '').toLowerCase();
      const ville = (a.ville || '').toLowerCase();
      const categorie = (a.categorie_nom || a.categorie || '').toLowerCase();
      return titre.includes(q) || ville.includes(q) || categorie.includes(q);
    });
  }, [annoncesList, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredAnnonces.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedAnnonces = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return filteredAnnonces.slice(start, start + perPage);
  }, [filteredAnnonces, currentPage]);

  if (isLoading) {
    return (
      <div className="site-wrap page mes-annonces-page" style={{ padding: '48px', textAlign: 'center' }}>
        <Icon name="loader" size={32} style={{ animation: 'spin 1s linear infinite' }} />
        <p className="t-petit">Chargement de vos annonces...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="site-wrap page mes-annonces-page" style={{ padding: '48px', textAlign: 'center', color: 'var(--etat-erreur)' }}>
        <Icon name="error" size={48} />
        <h2 className="t-h3">Impossible de charger vos annonces.</h2>
        <p className="t-petit">Vérifiez votre connexion ou reconnectez-vous.</p>
      </div>
    );
  }

  const totalVues = annoncesList.reduce((acc, a) => acc + (Number(a.vues) || 0), 0);
  const ventesEncaissees = annoncesList
    .filter((a) => ['vendue', 'vendu'].includes((a.statut || '').toLowerCase()))
    .reduce((acc, a) => acc + (Number(a.prix) || 0), 0);

  return (
    <div className="site-wrap page mes-annonces-page">
      {/* Fil d'ariane & En-tête */}
      <div className="mes-annonces__top">
        <div>
          <p className="t-petit mes-annonces__breadcrumb">
            <Link to="/profile">Mon compte</Link> &gt; <span>Mes annonces</span>
          </p>
          <h1 className="t-h1">Mes annonces</h1>
        </div>
        <Link to="/publier" className="ui-btn ui-btn--primary">
          <Icon name="add" /> Publier une annonce
        </Link>
      </div>

      {/* 4 cartes statistiques */}
      <div className="mes-annonces__stats">
        <div className="panel mes-annonces__stat-card">
          <span className="mes-annonces__stat-icon mes-annonces__stat-icon--violet">
            <Icon name="inventory_2" size={20} />
          </span>
          <div>
            <span className="t-petit mes-annonces__stat-label">Annonces actives</span>
            <div className="t-h2 mes-annonces__stat-value">{counts.actives}</div>
          </div>
        </div>

        <div className="panel mes-annonces__stat-card">
          <span className="mes-annonces__stat-icon mes-annonces__stat-icon--blue">
            <Icon name="visibility" size={20} />
          </span>
          <div>
            <span className="t-petit mes-annonces__stat-label">Vues ce mois-ci</span>
            <div className="t-h2 mes-annonces__stat-value">
              {new Intl.NumberFormat('fr-FR').format(totalVues)}
            </div>
          </div>
        </div>

        <div className="panel mes-annonces__stat-card">
          <span className="mes-annonces__stat-icon mes-annonces__stat-icon--amber">
            <Icon name="chat_bubble_outline" size={20} />
          </span>
          <div>
            <span className="t-petit mes-annonces__stat-label">En attente de modération</span>
            <div className="t-h2 mes-annonces__stat-value">{counts.moderation}</div>
          </div>
        </div>

        <div className="panel mes-annonces__stat-card">
          <span className="mes-annonces__stat-icon mes-annonces__stat-icon--green">
            <Icon name="payments" size={20} />
          </span>
          <div>
            <span className="t-petit mes-annonces__stat-label">Ventes encaissées</span>
            <div className="t-h2 mes-annonces__stat-value">
              {new Intl.NumberFormat('fr-FR').format(ventesEncaissees)} FCFA
            </div>
          </div>
        </div>
      </div>

      {/* Bloc Tableau + Filtres + Recherche */}
      <div className="panel mes-annonces__board">
        <div className="mes-annonces__toolbar">
          <div className="mes-annonces__tabs" role="tablist" aria-label="Filtrer par statut">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className={`mes-annonces__tab ${isActive ? 'is-active' : ''}`}
                >
                  <span>{tab.label}</span>
                  <span className="mes-annonces__tab-count">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="mes-annonces__search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Rechercher dans mes annonces"
              aria-label="Rechercher dans mes annonces"
            />
          </div>
        </div>

        {/* En-têtes desktop */}
        <div className="mes-annonces__thead">
          <div>Annonce</div>
          <div>Statut</div>
          <div>Prix</div>
          <div>Vues</div>
          <div>Favoris</div>
          <div>Publiée le</div>
          <div className="mes-annonces__thead-actions">Actions</div>
        </div>

        {/* Lignes */}
        {paginatedAnnonces.length === 0 ? (
          <div className="mes-annonces__empty">
            <Icon name="inventory_2" size={48} style={{ color: 'var(--neutre-300)' }} />
            <p className="t-petit">Aucune annonce trouvée pour ce filtre.</p>
          </div>
        ) : (
          <div className="mes-annonces__tbody">
            {paginatedAnnonces.map((annonce) => (
              <MesAnnoncesRow
                key={annonce.id}
                annonce={annonce}
                onPause={(id) => pauseMutation.mutate(id)}
                onDelete={(id) => {
                  if (window.confirm('Supprimer définitivement cette annonce ?')) {
                    deleteMutation.mutate(id);
                  }
                }}
              />
            ))}
          </div>
        )}

        {/* Pied du tableau : compteur + pagination */}
        {filteredAnnonces.length > 0 && (
          <div className="mes-annonces__footer">
            <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
              {paginatedAnnonces.length} annonce{paginatedAnnonces.length > 1 ? 's' : ''} sur {filteredAnnonces.length}
            </span>

            {totalPages > 1 && (
              <div className="mes-annonces__pagination">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Page précédente"
                >
                  <Icon name="chevron_left" size={18} />
                </button>

                {[...Array(totalPages)].map((_, idx) => {
                  const num = idx + 1;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={currentPage === num ? 'is-current' : ''}
                    >
                      {num}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Page suivante"
                >
                  <Icon name="chevron_right" size={18} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}