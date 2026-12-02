import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCommandes } from '../hooks/useComande';
import { Icon } from '../components/ui/Icon';

// Map des statuts pour l'affichage
const STATUS_MAP = {
  attente_paiement: { label: 'En attente', tone: 'warning' },
  payee: { label: 'Payée', tone: 'info' },
  en_preparation: { label: 'Préparée', tone: 'primary' },
  expediee: { label: 'En transit', tone: 'info' },
  livree: { label: 'Livrée', tone: 'success' },
  annulee: { label: 'Annulée', tone: 'error' },
  litige: { label: 'Litige', tone: 'error' },
};

export default function MesCommandes() {
  const [activeTab, setActiveTab] = useState('toutes');
  const { data: commandes, isLoading } = useCommandes();

  if (isLoading) return <div className="site-wrap page">Chargement...</div>;

  const commandesList = Array.isArray(commandes) ? commandes : [];
  const filtered = commandesList.filter(c => {
    if (activeTab === 'toutes') return true;
    // On groupe les statuts pour les onglets
    if (activeTab === 'en_cours') return ['attente_paiement', 'payee', 'en_preparation', 'expediee'].includes(c.statut);
    if (activeTab === 'livrees') return c.statut === 'livree';
    if (activeTab === 'annulees') return c.statut === 'annulee';
    return true;
  });

  return (
    <div className="site-wrap page">
      <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Mon compte &gt; Mes commandes</p>
      <h1 className="t-h1" style={{ marginBottom: '24px' }}>Mes commandes</h1>

      {/* Onglets */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {[
          { id: 'toutes', label: 'Toutes' },
          { id: 'en_cours', label: 'En cours' },
          { id: 'livrees', label: 'Livrées' },
          { id: 'annulees', label: 'Annulées' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`ui-btn ${activeTab === tab.id ? 'ui-btn--primary' : 'ui-btn--secondary'}`}
            style={{ borderRadius: '99px', height: '36px', padding: '0 16px', fontSize: '14px' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tableau */}
      <div className="panel" style={{ overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 2fr 1fr 1fr 1.5fr 1fr', gap: '16px', padding: '12px 20px', background: 'var(--neutre-50)', fontWeight: 600, fontSize: '14px', color: 'var(--texte-secondaire)' }}>
          <div>Commande</div>
          <div>Article</div>
          <div>Vendeur</div>
          <div>Total</div>
          <div>Statut</div>
          <div style={{ textAlign: 'right' }}>Actions</div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--texte-secondaire)' }}>Aucune commande trouvée.</div>
        ) : (
          filtered.map(cmd => (
            <div key={cmd.id} style={{ display: 'grid', gridTemplateColumns: '1.5fr 2fr 1fr 1fr 1.5fr 1fr', gap: '16px', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--neutre-200)' }}>
              <div>
                <p style={{ fontWeight: 600 }}>ALM-{cmd.id.toString().padStart(6, '0')}</p>
                <p className="t-legende" style={{ color: 'var(--texte-secondaire)' }}>{new Date(cmd.created_at).toLocaleDateString('fr-FR')}</p>
              </div>
              <div>
                <p style={{ fontWeight: 500 }}>Annonce #{cmd.annonce_id}</p> {/* Idéalement le titre de l'annonce */}
              </div>
              <div className="t-petit">{cmd.vendeur_id}</div>
              <div style={{ fontWeight: 700 }}>{new Intl.NumberFormat('fr-CM').format(cmd.montant_total)} FCFA</div>
              <div>
                <span className={`ui-badge`} data-tone={STATUS_MAP[cmd.statut]?.tone || 'neutral'}>
                  {STATUS_MAP[cmd.statut]?.label || cmd.statut}
                </span>
              </div>
              <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <Link to={`/commandes/${cmd.id}`} className="ui-btn ui-btn--tertiary ui-btn--sm" style={{ padding: '0 8px' }}>Détail</Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}