// import { useState } from 'react';
// import { Link } from 'react-router-dom';
// import { useCommandes } from '../hooks/useComande';
// import { Icon } from '../components/ui/Icon';

// // Map des statuts pour l'affichage
// const STATUS_MAP = {
//   attente_paiement: { label: 'En attente', tone: 'warning' },
//   payee: { label: 'Payée', tone: 'info' },
//   en_preparation: { label: 'Préparée', tone: 'primary' },
//   expediee: { label: 'En transit', tone: 'info' },
//   livree: { label: 'Livrée', tone: 'success' },
//   annulee: { label: 'Annulée', tone: 'error' },
//   litige: { label: 'Litige', tone: 'error' },
// };

// export default function MesCommandes() {
//   const [activeTab, setActiveTab] = useState('toutes');
//   const { data: commandes, isLoading } = useCommandes();

//   if (isLoading) return <div className="site-wrap page">Chargement...</div>;

//   const commandesList = Array.isArray(commandes) ? commandes : [];
//   const filtered = commandesList.filter(c => {
//     if (activeTab === 'toutes') return true;
//     // On groupe les statuts pour les onglets
//     if (activeTab === 'en_cours') return ['attente_paiement', 'payee', 'en_preparation', 'expediee'].includes(c.statut);
//     if (activeTab === 'livrees') return c.statut === 'livree';
//     if (activeTab === 'annulees') return c.statut === 'annulee';
//     return true;
//   });

//   return (
//     <div className="site-wrap page">
//       <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Mon compte &gt; Mes commandes</p>
//       <h1 className="t-h1" style={{ marginBottom: '24px' }}>Mes commandes</h1>

//       {/* Onglets */}
//       <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
//         {[
//           { id: 'toutes', label: 'Toutes' },
//           { id: 'en_cours', label: 'En cours' },
//           { id: 'livrees', label: 'Livrées' },
//           { id: 'annulees', label: 'Annulées' },
//         ].map(tab => (
//           <button
//             key={tab.id}
//             onClick={() => setActiveTab(tab.id)}
//             className={`ui-btn ${activeTab === tab.id ? 'ui-btn--primary' : 'ui-btn--secondary'}`}
//             style={{ borderRadius: '99px', height: '36px', padding: '0 16px', fontSize: '14px' }}
//           >
//             {tab.label}
//           </button>
//         ))}
//       </div>

//       {/* Tableau */}
//       <div className="panel" style={{ overflow: 'hidden' }}>
//         <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 2fr 1fr 1fr 1.5fr 1fr', gap: '16px', padding: '12px 20px', background: 'var(--neutre-50)', fontWeight: 600, fontSize: '14px', color: 'var(--texte-secondaire)' }}>
//           <div>Commande</div>
//           <div>Article</div>
//           <div>Vendeur</div>
//           <div>Total</div>
//           <div>Statut</div>
//           <div style={{ textAlign: 'right' }}>Actions</div>
//         </div>

//         {filtered.length === 0 ? (
//           <div style={{ padding: '48px', textAlign: 'center', color: 'var(--texte-secondaire)' }}>Aucune commande trouvée.</div>
//         ) : (
//           filtered.map(cmd => (
//             <div key={cmd.id} style={{ display: 'grid', gridTemplateColumns: '1.5fr 2fr 1fr 1fr 1.5fr 1fr', gap: '16px', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--neutre-200)' }}>
//               <div>
//                 <p style={{ fontWeight: 600 }}>ALM-{cmd.id.toString().padStart(6, '0')}</p>
//                 <p className="t-legende" style={{ color: 'var(--texte-secondaire)' }}>{new Date(cmd.created_at).toLocaleDateString('fr-FR')}</p>
//               </div>
//               <div>
//                 <p style={{ fontWeight: 500 }}>Annonce #{cmd.annonce_id}</p> {/* Idéalement le titre de l'annonce */}
//               </div>
//               <div className="t-petit">{cmd.vendeur_id}</div>
//               <div style={{ fontWeight: 700 }}>{new Intl.NumberFormat('fr-CM').format(cmd.montant_total)} FCFA</div>
//               <div>
//                 <span className={`ui-badge`} data-tone={STATUS_MAP[cmd.statut]?.tone || 'neutral'}>
//                   {STATUS_MAP[cmd.statut]?.label || cmd.statut}
//                 </span>
//               </div>
//               <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
//                 <Link to={`/commandes/${cmd.id}`} className="ui-btn ui-btn--tertiary ui-btn--sm" style={{ padding: '0 8px' }}>Détail</Link>
//               </div>
//             </div>
//           ))
//         )}
//       </div>
//     </div>
//   );
// }


import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCommandes } from '../hooks/useComande';
import { Icon } from '../components/ui/Icon';
import { fixImageUrl } from '../utils/image';

const STATUS_MAP = {
  attente_paiement: { label: 'En attente', icon: 'schedule', tone: 'warning' },
  payee: { label: 'Confirmée', icon: 'check_circle', tone: 'info' },
  en_preparation: { label: 'Préparée', icon: 'inventory_2', tone: 'primary' },
  expediee: { label: 'En transit', icon: 'local_shipping', tone: 'info' },
  livree: { label: 'Livrée', icon: 'check_circle', tone: 'success' },
  annulee: { label: 'Annulée', icon: 'cancel', tone: 'error' },
  litige: { label: 'Litige', icon: 'gavel', tone: 'error' },
};

const getVendeurLabel = (cmd) => {
  if (typeof cmd?.vendeur === 'string' && cmd.vendeur.trim()) return cmd.vendeur;
  return (
    cmd?.vendeur_nom ||
    cmd?.vendeur?.nom ||
    cmd?.vendeur?.name ||
    cmd?.boutique?.nom ||
    cmd?.nom_vendeur ||
    'Vendeur vérifié'
  );
};

const getArticleTitle = (cmd) =>
  cmd?.annonce_titre ||
  cmd?.annonce?.titre ||
  cmd?.article_titre ||
  cmd?.produit?.titre ||
  `Annonce #${cmd?.annonce_id ?? cmd?.id ?? ''}`;

const getArticleImage = (cmd) => {
  const raw =
    cmd?.annonce_image ||
    cmd?.annonce?.images?.[0] ||
    cmd?.annonce?.image ||
    cmd?.article_image ||
    cmd?.image;
  return fixImageUrl(raw) || 'https://placehold.co/64x52?text=ALIMMA';
};

const getPaiementLabel = (cmd) => {
  if (cmd?.paiement_libelle) return cmd.paiement_libelle;
  if (cmd?.mode_paiement === 'especes' || cmd?.mode_paiement === 'cash') {
    return cmd?.statut === 'livree' ? 'Espèces, réglé' : 'À la livraison';
  }
  if (cmd?.statut === 'annulee') return 'Non réglée';
  return 'À la livraison';
};

const formatOrderCode = (cmd) => {
  if (cmd?.numero || cmd?.reference) return cmd.numero || cmd.reference;
  const year = cmd?.created_at ? new Date(cmd.created_at).getFullYear() : '2026';
  return `ALM-${year}-${String(cmd?.id ?? '').padStart(5, '0')}`;
};

export default function MesCommandes() {
  const [activeTab, setActiveTab] = useState('toutes');
  const [searchQuery, setSearchQuery] = useState('');
  const { data: commandes, isLoading, isError } = useCommandes();

  const commandesList = useMemo(
    () => (Array.isArray(commandes) ? commandes : (commandes?.data || [])),
    [commandes]
  );

  const counts = useMemo(() => {
    const enCoursStatuts = ['attente_paiement', 'payee', 'en_preparation', 'expediee'];
    return {
      toutes: commandesList.length,
      en_cours: commandesList.filter((c) => enCoursStatuts.includes(c.statut)).length,
      livrees: commandesList.filter((c) => c.statut === 'livree').length,
      annulees: commandesList.filter((c) => c.statut === 'annulee').length,
      litiges: commandesList.filter((c) => c.statut === 'litige').length,
    };
  }, [commandesList]);

  const tabs = [
    { id: 'toutes', label: 'Toutes', count: counts.toutes },
    { id: 'en_cours', label: 'En cours', count: counts.en_cours },
    { id: 'livrees', label: 'Livrées', count: counts.livrees },
    { id: 'annulees', label: 'Annulées', count: counts.annulees },
    { id: 'litiges', label: 'Litiges', count: counts.litiges },
  ];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const enCoursStatuts = ['attente_paiement', 'payee', 'en_preparation', 'expediee'];

    return commandesList.filter((c) => {
      let matchTab = true;
      if (activeTab === 'en_cours') matchTab = enCoursStatuts.includes(c.statut);
      else if (activeTab === 'livrees') matchTab = c.statut === 'livree';
      else if (activeTab === 'annulees') matchTab = c.statut === 'annulee';
      else if (activeTab === 'litiges') matchTab = c.statut === 'litige';

      if (!matchTab) return false;
      if (!q) return true;

      const code = formatOrderCode(c).toLowerCase();
      const article = getArticleTitle(c).toLowerCase();
      const vendeur = getVendeurLabel(c).toLowerCase();
      return code.includes(q) || article.includes(q) || vendeur.includes(q);
    });
  }, [commandesList, activeTab, searchQuery]);

  if (isLoading) {
    return (
      <div className="site-wrap page mes-commandes-page">
        <div className="panel mes-commandes__state">
          <Icon name="loader" size={28} />
          <p className="t-petit">Chargement de vos commandes...</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="site-wrap page mes-commandes-page">
        <div className="panel mes-commandes__state">
          <Icon name="error" size={32} />
          <p className="t-petit">Impossible de charger vos commandes.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="site-wrap page mes-commandes-page">
      <p className="t-petit mes-commandes__breadcrumb">
        <Link to="/profile">Mon compte</Link> &gt; <span>Mes commandes</span>
      </p>
      <h1 className="t-h1 mes-commandes__title">Mes commandes</h1>

      {/* Onglets + Recherche */}
      <div className="mes-commandes__toolbar">
        <div className="mes-commandes__tabs" role="tablist" aria-label="Filtrer les commandes">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`mes-commandes__tab ${isActive ? 'is-active' : ''}`}
              >
                <span>{tab.label}</span>
                <span className="mes-commandes__tab-count">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="mes-commandes__search">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="N° de commande ou article"
            aria-label="Rechercher par numéro de commande ou article"
          />
        </div>
      </div>

      {/* Tableau / Liste responsive */}
      <div className="panel mes-commandes__board">
        <div className="mes-commandes__thead">
          <div>Commande</div>
          <div>Article</div>
          <div>Vendeur</div>
          <div>Total</div>
          <div>Paiement</div>
          <div>Statut</div>
          <div className="mes-commandes__thead-actions">Actions</div>
        </div>

        {filtered.length === 0 ? (
          <div className="mes-commandes__empty">
            <Icon name="receipt_long" size={40} />
            <p className="t-petit">Aucune commande trouvée.</p>
          </div>
        ) : (
          <div className="mes-commandes__rows">
            {filtered.map((cmd) => {
              const statusCfg = STATUS_MAP[cmd.statut] || {
                label: cmd.statut || 'En cours',
                icon: 'info',
                tone: 'neutral',
              };
              const canCancel = ['attente_paiement', 'payee', 'en_preparation'].includes(cmd.statut);
              const canRate = cmd.statut === 'livree';

              return (
                <div key={cmd.id} className="commande-row">
                  <div className="commande-row__code">
                    <p className="commande-row__num">{formatOrderCode(cmd)}</p>
                    <p className="t-legende commande-row__date">
                      {cmd.created_at ? new Date(cmd.created_at).toLocaleDateString('fr-FR') : '—'}
                    </p>
                  </div>

                  <div className="commande-row__article">
                    <img
                      src={getArticleImage(cmd)}
                      alt={getArticleTitle(cmd)}
                      className="commande-row__thumb"
                      onError={(e) => {
                        e.currentTarget.src = 'https://placehold.co/64x52?text=ALIMMA';
                      }}
                    />
                    <span className="commande-row__article-name">{getArticleTitle(cmd)}</span>
                  </div>

                  <div className="t-petit commande-row__seller" data-label="Vendeur">
                    {getVendeurLabel(cmd)}
                  </div>

                  <div className="commande-row__total" data-label="Total">
                    {new Intl.NumberFormat('fr-FR').format(Number(cmd.montant_total) || 0)} FCFA
                  </div>

                  <div className="t-petit commande-row__payment" data-label="Paiement">
                    {getPaiementLabel(cmd)}
                  </div>

                  <div className="commande-row__status" data-label="Statut">
                    <span className={`cmd-status cmd-status--${statusCfg.tone}`}>
                      <Icon name={statusCfg.icon} size={14} />
                      <span>{statusCfg.label}</span>
                    </span>
                  </div>

                  <div className="commande-row__actions">
                    {canCancel && (
                      <Link
                        to={`/commandes/${cmd.id}`}
                        className="commande-row__pill-btn commande-row__pill-btn--cancel"
                      >
                        <Icon name="cancel" size={14} />
                        <span>Annuler</span>
                      </Link>
                    )}

                    {canRate && (
                      <Link
                        to={`/commandes/${cmd.id}#noter`}
                        className="commande-row__pill-btn commande-row__pill-btn--rate"
                      >
                        <Icon name="star_border" size={14} />
                        <span>Noter le vendeur</span>
                      </Link>
                    )}

                    <Link to={`/commandes/${cmd.id}`} className="commande-row__detail-link">
                      Détail
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}