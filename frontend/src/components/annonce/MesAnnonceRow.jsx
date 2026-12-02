import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { fixImageUrl } from '../../utils/image';

const STATUS_MAP = {
  active: { label: 'Active', tone: 'success', icon: 'check_circle' },
  en_attente_moderation: { label: 'En attente de modération', tone: 'warning', icon: 'schedule' },
  rejetee: { label: 'Rejetée', tone: 'error', icon: 'cancel' },
  en_pause: { label: 'En pause', tone: 'neutral', icon: 'pause_circle' },
  vendue: { label: 'Vendue', tone: 'primary', icon: 'sell' },
  expiree: { label: 'Expirée', tone: 'neutral', icon: 'event_busy' },
};

export default function MesAnnoncesRow({ annonce, onPause, onDelete }) {
  const status = STATUS_MAP[annonce.statut] || STATUS_MAP.en_attente_moderation;
  const imageUrl = fixImageUrl(annonce.images?.[0]);
  const formattedPrice = new Intl.NumberFormat('fr-CM').format(annonce.prix);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1.5fr', gap: '16px', alignItems: 'center', padding: '16px', borderBottom: '1px solid var(--neutre-200)' }}>
      {/* Colonne Produit */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <img src={imageUrl} alt="" style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover' }} />
        <div>
          <Link to={`/annonces/${annonce.id}`} style={{ fontWeight: 600, color: 'var(--texte-principal)', textDecoration: 'none' }}>
            {annonce.titre}
          </Link>
          <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
            {annonce.type_vente === 'enchere' ? 'Enchère' : 'Prix fixe'}
          </div>
        </div>
      </div>

      {/* Colonne Statut */}
      <div>
        <span className={`ui-badge`} data-tone={status.tone}>
          <Icon name={status.icon} size={14} /> {status.label}
        </span>
        {annonce.statut === 'rejetee' && (
          <p className="t-legende" style={{ color: 'var(--etat-erreur)', marginTop: '4px' }}>
            Motif : photos floues... (Voir détails)
          </p>
        )}
      </div>

      {/* Colonne Prix / Stats */}
      <div>
        <div style={{ fontWeight: 700 }}>{formattedPrice} FCFA</div>
        <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
          {annonce.nb_vues} vues
        </div>
      </div>

      {/* Colonne Date */}
      <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
        {new Date(annonce.date_publication).toLocaleDateString('fr-FR')}
      </div>

      {/* Colonne Actions */}
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <Link to={`/mes-annonces/modifier/${annonce.id}`} className="ui-iconbtn ui-iconbtn--ghost" title="Modifier">
          <Icon name="edit" size={20} />
        </Link>
        <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => onPause(annonce.id)} title="Mettre en pause">
          <Icon name={annonce.statut === 'en_pause' ? 'play_arrow' : 'pause'} size={20} />
        </button>
        <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => onDelete(annonce.id)} style={{ color: 'var(--etat-erreur)' }} title="Supprimer">
          <Icon name="delete" size={20} />
        </button>
      </div>
    </div>
  );
}