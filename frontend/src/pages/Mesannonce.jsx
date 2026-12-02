import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMesAnnonces, useDeleteAnnonce, useTogglePauseAnnonce } from '../hooks/useMesAnnonce';
import MesAnnoncesRow from '../components/annonce/MesAnnonceRow';
import { Icon } from '../components/ui/Icon';

export default function MesAnnonces() {
  const { data: annonces, isLoading, isError } = useMesAnnonces();
  const deleteMutation = useDeleteAnnonce();
  const pauseMutation = useTogglePauseAnnonce();

  const [activeTab, setActiveTab] = useState('toutes');

  if (isLoading) {
    return (
      <div className="site-wrap page" style={{ padding: '48px', textAlign: 'center' }}>
        <Icon name="loader" size={32} style={{ animation: 'spin 1s linear infinite' }} />
        <p className="t-petit">Chargement de vos annonces...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="site-wrap page" style={{ padding: '48px', textAlign: 'center', color: 'var(--etat-erreur)' }}>
        <Icon name="error" size={48} />
        <h2 className="t-h3">Impossible de charger vos annonces.</h2>
        <p className="t-petit">Vérifiez votre connexion ou reconnectez-vous.</p>
      </div>
    );
  }

  // ✅ L'API renvoie un tableau direct, on s'assure que c'est bien un array
  const annoncesList = Array.isArray(annonces) ? annonces : (annonces?.data || []);

  // Filtrage par onglet
  const filteredAnnonces = annoncesList.filter((a) => {
    if (activeTab === 'toutes') return true;
    if (activeTab === 'actives') return a.statut === 'active';
    if (activeTab === 'moderation') return a.statut === 'en_attente_moderation';
    if (activeTab === 'en_pause') return a.statut === 'en_pause';
    if (activeTab === 'vendues') return a.statut === 'vendue';
    return true;
  });

  // Statistiques dynamiques
  const nbActives = annoncesList.filter((a) => a.statut === 'active').length;
  const nbModeration = annoncesList.filter((a) => a.statut === 'en_attente_moderation').length;
  const nbVendues = annoncesList.filter((a) => a.statut === 'vendue').length;

  return (
    <div className="site-wrap page">
      {/* En-tête */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <p className="t-petit" style={{ color: 'var(--texte-secondaire)', marginBottom: '4px' }}>Mon compte &gt; Mes annonces</p>
          <h1 className="t-h1">Mes annonces</h1>
        </div>
        <Link to="/publier" className="ui-btn ui-btn--primary">
          <Icon name="add" /> Publier une annonce
        </Link>
      </div>

      {/* Statistiques */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div className="panel" style={{ padding: '20px' }}>
          <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Annonces actives</span>
          <div className="t-h2">{nbActives}</div>
        </div>
        <div className="panel" style={{ padding: '20px' }}>
          <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>En attente de modération</span>
          <div className="t-h2">{nbModeration}</div>
        </div>
        <div className="panel" style={{ padding: '20px' }}>
          <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Ventes réalisées</span>
          <div className="t-h2">{nbVendues}</div>
        </div>
        <div className="panel" style={{ padding: '20px' }}>
          <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Total annonces</span>
          <div className="t-h2">{annoncesList.length}</div>
        </div>
      </div>

      {/* Tableau */}
      <div className="panel" style={{ overflow: 'hidden' }}>
        {/* Onglets */}
        <div style={{ display: 'flex', gap: '24px', padding: '0 20px', borderBottom: '1px solid var(--neutre-200)', overflowX: 'auto' }}>
          {[
            { id: 'toutes', label: 'Toutes' },
            { id: 'actives', label: 'Actives' },
            { id: 'moderation', label: 'Modération' },
            { id: 'en_pause', label: 'En Pause' },
            { id: 'vendues', label: 'Vendues' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '16px 0',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === tab.id ? '2px solid var(--marque-primaire)' : '2px solid transparent',
                fontWeight: activeTab === tab.id ? 700 : 500,
                color: activeTab === tab.id ? 'var(--marque-primaire)' : 'var(--texte-secondaire)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                font: 'inherit',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* En-têtes */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2.5fr) 1.5fr 1fr 1fr 120px', gap: '16px', padding: '12px 20px', background: 'var(--neutre-50)', fontWeight: 600, fontSize: '14px', color: 'var(--texte-secondaire)' }}>
          <div>Annonce</div>
          <div>Statut</div>
          <div>Prix</div>
          <div>Publiée le</div>
          <div style={{ textAlign: 'right' }}>Actions</div>
        </div>

        {/* Lignes */}
        {filteredAnnonces.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--texte-secondaire)' }}>
            <Icon name="inventory_2" size={48} style={{ color: 'var(--neutre-300)' }} />
            <p className="t-petit" style={{ marginTop: '12px' }}>Aucune annonce dans cette catégorie.</p>
          </div>
        ) : (
          filteredAnnonces.map((annonce) => (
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
          ))
        )}
      </div>
    </div>
  );
}