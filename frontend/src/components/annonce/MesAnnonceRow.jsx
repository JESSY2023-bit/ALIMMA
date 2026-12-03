// import { Link } from 'react-router-dom';
// import { Icon } from '../ui/Icon';
// import { fixImageUrl } from '../../utils/image';

// const STATUS_MAP = {
//   active: { label: 'Active', tone: 'success', icon: 'check_circle' },
//   en_attente_moderation: { label: 'En attente de modération', tone: 'warning', icon: 'schedule' },
//   rejetee: { label: 'Rejetée', tone: 'error', icon: 'cancel' },
//   en_pause: { label: 'En pause', tone: 'neutral', icon: 'pause_circle' },
//   vendue: { label: 'Vendue', tone: 'primary', icon: 'sell' },
//   expiree: { label: 'Expirée', tone: 'neutral', icon: 'event_busy' },
// };

// export default function MesAnnoncesRow({ annonce, onPause, onDelete }) {
//   const status = STATUS_MAP[annonce.statut] || STATUS_MAP.en_attente_moderation;
//   const imageUrl = fixImageUrl(annonce.images?.[0]);
//   const formattedPrice = new Intl.NumberFormat('fr-CM').format(annonce.prix);

//   return (
//     <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1.5fr', gap: '16px', alignItems: 'center', padding: '16px', borderBottom: '1px solid var(--neutre-200)' }}>
//       {/* Colonne Produit */}
//       <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
//         <img src={imageUrl} alt="" style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover' }} />
//         <div>
//           <Link to={`/annonces/${annonce.id}`} style={{ fontWeight: 600, color: 'var(--texte-principal)', textDecoration: 'none' }}>
//             {annonce.titre}
//           </Link>
//           <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//             {annonce.type_vente === 'enchere' ? 'Enchère' : 'Prix fixe'}
//           </div>
//         </div>
//       </div>

//       {/* Colonne Statut */}
//       <div>
//         <span className={`ui-badge`} data-tone={status.tone}>
//           <Icon name={status.icon} size={14} /> {status.label}
//         </span>
//         {annonce.statut === 'rejetee' && (
//           <p className="t-legende" style={{ color: 'var(--etat-erreur)', marginTop: '4px' }}>
//             Motif : photos floues... (Voir détails)
//           </p>
//         )}
//       </div>

//       {/* Colonne Prix / Stats */}
//       <div>
//         <div style={{ fontWeight: 700 }}>{formattedPrice} FCFA</div>
//         <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//           {annonce.nb_vues} vues
//         </div>
//       </div>

//       {/* Colonne Date */}
//       <div className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//         {new Date(annonce.date_publication).toLocaleDateString('fr-FR')}
//       </div>

//       {/* Colonne Actions */}
//       <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
//         <Link to={`/mes-annonces/modifier/${annonce.id}`} className="ui-iconbtn ui-iconbtn--ghost" title="Modifier">
//           <Icon name="edit" size={20} />
//         </Link>
//         <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => onPause(annonce.id)} title="Mettre en pause">
//           <Icon name={annonce.statut === 'en_pause' ? 'play_arrow' : 'pause'} size={20} />
//         </button>
//         <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => onDelete(annonce.id)} style={{ color: 'var(--etat-erreur)' }} title="Supprimer">
//           <Icon name="delete" size={20} />
//         </button>
//       </div>
//     </div>
//   );
// }


import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { fixImageUrl } from '../../utils/image';

const formatPrice = (amount = 0) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(amount) || 0)} FCFA`;

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const getStatusBadge = (statut = '') => {
  const s = statut.toLowerCase();
  if (s === 'active' || s === 'actif') {
    return { label: 'Active', icon: 'check_circle', tone: 'active' };
  }
  if (s === 'en_attente_moderation' || s === 'en_attente' || s === 'moderation') {
    return { label: 'En attente de modération', icon: 'schedule', tone: 'pending' };
  }
  if (s === 'en_pause' || s === 'pause') {
    return { label: 'En pause', icon: 'pause_circle', tone: 'paused' };
  }
  if (s === 'rejetee' || s === 'rejetée' || s === 'rejete') {
    return { label: 'Rejetée', icon: 'block', tone: 'rejected' };
  }
  if (s === 'vendue' || s === 'vendu') {
    return { label: 'Vendue', icon: 'sell', tone: 'sold' };
  }
  if (s === 'expiree' || s === 'expirée' || s === 'expire') {
    return { label: 'Expirée', icon: 'event_busy', tone: 'expired' };
  }
  return { label: statut || 'Brouillon', icon: 'info', tone: 'default' };
};

export default function MesAnnoncesRow({ annonce, onPause, onDelete }) {
  if (!annonce) return null;

  const badge = getStatusBadge(annonce.statut);
  const isPaused = ['en_pause', 'pause'].includes((annonce.statut || '').toLowerCase());
  const isRejected = badge.tone === 'rejected';
  const rawImg = annonce.images?.[0] ?? annonce.image;
  const imgSrc = fixImageUrl(rawImg) || 'https://placehold.co/80x64?text=ALIMMA';

  const typeLabel =
    annonce.type_vente === 'enchere'
      ? `Enchère${annonce.nb_offres ? ` · ${annonce.nb_offres} offres` : ''}`
      : 'Prix fixe';

  return (
    <div className={`annonce-row ${isRejected ? 'annonce-row--rejected' : ''}`}>
      <div className="annonce-row__grid">
        {/* 1. Annonce */}
        <div className="annonce-row__item">
          <img
            src={imgSrc}
            alt={annonce.titre}
            className="annonce-row__thumb"
            onError={(e) => {
              e.currentTarget.src = 'https://placehold.co/80x64?text=ALIMMA';
            }}
          />
          <div className="annonce-row__info">
            <Link to={`/annonces/${annonce.id}`} className="annonce-row__title">
              {annonce.titre}
            </Link>
            <span className="annonce-row__sub">{typeLabel}</span>
          </div>
        </div>

        {/* 2. Statut */}
        <div data-label="Statut">
          <span className={`status-pill status-pill--${badge.tone}`}>
            <Icon name={badge.icon} size={14} />
            <span>{badge.label}</span>
          </span>
        </div>

        {/* 3. Prix */}
        <div className="annonce-row__price" data-label="Prix">
          {formatPrice(annonce.prix)}
        </div>

        {/* 4. Vues */}
        <div className="annonce-row__metric" data-label="Vues">
          {annonce.vues != null ? new Intl.NumberFormat('fr-FR').format(annonce.vues) : '—'}
        </div>

        {/* 5. Favoris */}
        <div className="annonce-row__metric" data-label="Favoris">
          {annonce.favoris_count ?? annonce.nb_favoris ?? '—'}
        </div>

        {/* 6. Publiée le */}
        <div className="annonce-row__date" data-label="Publiée le">
          {formatDate(annonce.created_at || annonce.date_publication)}
        </div>

        {/* 7. Actions */}
        <div className="annonce-row__actions" data-label="Actions">
          <Link
            to={`/annonces/${annonce.id}/modifier`}
            className="annonce-row__action-btn"
            title="Modifier l'annonce"
            aria-label={`Modifier ${annonce.titre}`}
          >
            <Icon name="edit" size={17} />
          </Link>

          <button
            type="button"
            className="annonce-row__action-btn"
            title={isPaused ? 'Reprendre l’annonce' : 'Mettre en pause'}
            aria-label={isPaused ? 'Reprendre l’annonce' : 'Mettre en pause'}
            onClick={() => onPause?.(annonce.id)}
          >
            <Icon name={isPaused ? 'play_arrow' : 'pause'} size={17} />
          </button>

          <button
            type="button"
            className="annonce-row__action-btn annonce-row__action-btn--danger"
            title="Supprimer l'annonce"
            aria-label={`Supprimer ${annonce.titre}`}
            onClick={() => onDelete?.(annonce.id)}
          >
            <Icon name="delete" size={17} />
          </button>
        </div>
      </div>

      {isRejected && annonce.motif_rejet && (
        <p className="annonce-row__reject-reason">
          <strong>Motif :</strong> {annonce.motif_rejet}
        </p>
      )}
    </div>
  );
}