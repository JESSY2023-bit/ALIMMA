// Carte vendeur de la fiche annonce. Pas de bouton « Suivre » : l'API ne dit pas si on suit
// déjà un vendeur (écart noté dans FRONTEND_ECARTS.md).
import { Icon } from '../ui/Icon';

export default function SellerCard({ vendeur, vendeurNom }) {
  if (!vendeur) return null;

  return (
    <div className="panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div className="ui-avatar ui-avatar--l" style={{ background: 'var(--violet-100)' }}>
          {vendeur.photo_url ? <img src={vendeur.photo_url} alt={vendeurNom} /> : vendeurNom.charAt(0)}
        </div>
        <div>
          <h3 className="t-h4">{vendeurNom}</h3>
          <div className="ui-rating">
            <Icon name="star" filled size={16} />
            <span>{vendeur.note_moyenne || 'Nouveau'}</span>
            <span className="ui-rating__count">({vendeur.nb_avis} avis)</span>
          </div>
        </div>
      </div>
    </div>
  );
}