import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { vignette } from '../../utils/image';

// Carte annonce de l'accueil et des « annonces similaires ». Achat direct : le bouton
// mène au tunnel /commander/:id (pas de panier au MVP).

export default function AnnonceCard({ annonce, onToggleFavorite }) {
  const [isFav, setIsFav] = useState(Boolean(annonce?.est_favori));
  const [imgError, setImgError] = useState(false);

  if (!annonce) return null;

  const formattedPrice = new Intl.NumberFormat('fr-CM', {
    maximumFractionDigits: 0,
  }).format(annonce.prix || 0);

  const badgeText =
    annonce.promo_pourcentage
      ? `-${annonce.promo_pourcentage}%`
      : annonce.etat === 'neuf'
        ? 'Neuf'
        : annonce.etat === 'occasion'
          ? 'Occasion'
          : null;

  const resolvedUrl = vignette(annonce);
  const imageSrc = imgError ? 'https://placehold.co/320x240?text=ALIMMA' : resolvedUrl;

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !isFav;
    setIsFav(next);
    onToggleFavorite?.(annonce, next);
  };

  return (
    <article className="listing">
      <div className="listing__media">
        <img
          src={imageSrc}
          alt={annonce.titre || 'Annonce ALIMMA'}
          loading="lazy"
          onError={() => setImgError(true)}
        />

        {badgeText && (
          <span
            className="listing__sold"
            style={{
              background:
                annonce.etat === 'neuf' ? 'var(--bleu-700)' : 'var(--or-600)',
            }}
          >
            {badgeText}
          </span>
        )}

        <button
          type="button"
          className={`listing__fav ${isFav ? 'is-on' : ''}`}
          aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={isFav}
          onClick={handleFavoriteClick}
        >
          <Icon name={isFav ? 'favorite' : 'favorite_border'} size={18} filled={isFav} />
        </button>
      </div>

      <div className="listing__body">
        <h3 className="listing__title">
          <Link to={`/annonces/${annonce.id}`}>{annonce.titre}</Link>
        </h3>

        <div className="listing__meta">
          <Icon name="star" size={14} filled style={{ color: 'var(--or-400)' }} />
          <strong>{annonce.vendeur_note_moyenne || 'Nouveau'}</strong>
          {annonce.vendeur_nb_avis != null && <span>({annonce.vendeur_nb_avis})</span>}
        </div>

        <div className="listing__footer">
          <div>
            <div className="listing__price">
              {formattedPrice} <small>FCFA</small>
            </div>

            <div className="listing__meta">
              <Icon name="location_on" size={13} />
              <span>{annonce.ville || 'Cameroun'}</span>
            </div>
          </div>

          <Link
            to={`/commander/${annonce.id}`}
            className="listing__cart"
            aria-label={`Acheter ${annonce.titre}`}
          >
            <Icon name="shopping_bag" size={18} />
          </Link>
        </div>
      </div>
    </article>
  );
}