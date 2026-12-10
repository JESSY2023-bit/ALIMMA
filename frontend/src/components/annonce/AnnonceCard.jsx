// src/components/annonce/AnnonceCard.jsx — carte annonce (grille et liste) : photo, favori, note vendeur, prix, lieu, raccourci « Acheter » (achat direct, sans panier).
import { Link } from 'react-router-dom';
import { Icon } from '../ui';
import { vignette } from '../../utils/image';
import { formatFcfa } from '../../utils/checkout';
import BoutonFavori from './BoutonFavori';

export default function AnnonceCard({ annonce, layout = 'grid' }) {
  if (!annonce) return null;

  const img = vignette(annonce) || 'https://placehold.co/400x400?text=ALIMMA';
  const note = Number(annonce.vendeur_note_moyenne);
  const lieu = [annonce.quartier, annonce.ville].filter(Boolean).join(', ') || 'Cameroun';
  const isAuction = annonce.type_vente === 'enchere';
  const href = `/annonces/${annonce.id}`;

  return (
    <article className={`ac ac--${layout}`}>
      <div className="ac__media">
        <Link to={href} tabIndex={-1} aria-hidden="true">
          <img src={img} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = 'https://placehold.co/400x400?text=ALIMMA'; }} />
        </Link>
        {annonce.etat === 'neuf' && <span className="ac__tag ac__tag--new">Neuf</span>}
        {isAuction && <span className="ac__tag ac__tag--auction">Enchère</span>}
        <BoutonFavori annonce={annonce} className="ac__fav" />
      </div>

      <div className="ac__body">
        <h3 className="ac__title"><Link to={href}>{annonce.titre}</Link></h3>
        {Number.isFinite(note) && note > 0 && (
          <p className="ac__rating"><Icon name="star" filled size={14} /> <strong>{note.toFixed(1).replace('.', ',')}</strong></p>
        )}
        <p className="ac__price">{formatFcfa(annonce.prix).replace(' FCFA', '')} <small>FCFA</small></p>
        <p className="ac__place"><Icon name="location_on" size={14} /> <span className="ac__lieu">{lieu}</span></p>
        {!isAuction && (
          // Le tunnel est protégé : un visiteur passe par la connexion puis y revient.
          <Link to={`/commander/${annonce.id}`} className="ac__cart" aria-label={`Acheter « ${annonce.titre} »`}>
            <Icon name="shopping_bag" size={20} />
          </Link>
        )}
      </div>
    </article>
  );
}
