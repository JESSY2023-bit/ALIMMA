

// import { useState } from 'react';
// import { Link } from 'react-router-dom';
// import { Icon } from '../ui/Icon';
// import { fixImageUrl } from '../../utils/image';

// export default function AnnonceCard({ annonce, onAddToCart, onToggleFavorite }) {
//   const [isFav, setIsFav] = useState(Boolean(annonce?.est_favori));
//   const [imgError, setImgError] = useState(false);

//   if (!annonce) return null;

//   const formattedPrice = new Intl.NumberFormat('fr-CM', {
//     maximumFractionDigits: 0,
//   }).format(annonce.prix || 0);

//   const badgeText =
//     annonce.promo_pourcentage
//       ? `-${annonce.promo_pourcentage}%`
//       : annonce.etat === 'neuf'
//         ? 'Neuf'
//         : annonce.etat === 'occasion'
//           ? 'Occasion'
//           : null;

//   const resolvedUrl = fixImageUrl(annonce.images?.[0] ?? annonce.image);
//   const imageSrc = imgError ? 'https://placehold.co/320x240?text=ALIMMA' : resolvedUrl;

//   const handleFavoriteClick = (e) => {
//     e.preventDefault();
//     e.stopPropagation();
//     const next = !isFav;
//     setIsFav(next);
//     onToggleFavorite?.(annonce, next);
//   };

//   const handleCartClick = (e) => {
//     e.preventDefault();
//     e.stopPropagation();
//     onAddToCart?.(annonce);
//   };

//   return (
//     <article className="listing">
//       <div className="listing__media">
//         <img
//           src={imageSrc}
//           alt={annonce.titre || 'Annonce ALIMMA'}
//           loading="lazy"
//           onError={() => setImgError(true)}
//         />

//         {badgeText && (
//           <span
//             className="listing__sold"
//             style={{
//               background:
//                 annonce.etat === 'neuf' ? 'var(--bleu-700)' : 'var(--or-600)',
//             }}
//           >
//             {badgeText}
//           </span>
//         )}

//         <button
//           type="button"
//           className={`listing__fav ${isFav ? 'is-on' : ''}`}
//           aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
//           aria-pressed={isFav}
//           onClick={handleFavoriteClick}
//         >
//           <Icon name={isFav ? 'favorite' : 'favorite_border'} size={18} filled={isFav} />
//         </button>
//       </div>

//       <div className="listing__body">
//         <h3 className="listing__title">
//           <Link to={`/annonces/${annonce.id}`}>{annonce.titre}</Link>
//         </h3>

//         <div className="listing__meta">
//           <Icon name="star" size={14} filled style={{ color: 'var(--or-400)' }} />
//           <strong>{annonce.vendeur_note_moyenne || 'Nouveau'}</strong>
//           {annonce.vendeur_nb_avis != null && <span>({annonce.vendeur_nb_avis})</span>}
//         </div>

//         <div className="listing__footer">
//           <div>
//             <div className="listing__price">
//               {formattedPrice} <small>FCFA</small>
//             </div>

//             <div className="listing__meta">
//               <Icon name="location_on" size={13} />
//               <span>{annonce.ville || 'Cameroun'}</span>
//             </div>
//           </div>

//           <button
//             type="button"
//             className="listing__cart"
//             aria-label={`Ajouter ${annonce.titre} au panier`}
//             onClick={handleCartClick}
//           >
//             <Icon name="shopping_cart" size={18} />
//           </button>
//         </div>
//       </div>
//     </article>
//   );
// }


import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { fixImageUrl } from '../../utils/image';
import { useAddToPanier } from '../../hooks/usePanier'; // ⬅️ Import du hook

export default function AnnonceCard({ annonce, onToggleFavorite }) {
  const [isFav, setIsFav] = useState(Boolean(annonce?.est_favori));
  const [imgError, setImgError] = useState(false);
  
  // ⬇️ On utilise le hook de mutation pour ajouter au panier
  const { mutate: addToPanier, isPending } = useAddToPanier();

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

  const resolvedUrl = fixImageUrl(annonce.images?.[0] ?? annonce.image);
  const imageSrc = imgError ? 'https://placehold.co/320x240?text=ALIMMA' : resolvedUrl;

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !isFav;
    setIsFav(next);
    onToggleFavorite?.(annonce, next);
  };

  const handleCartClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // ✅ Appel API
    addToPanier({ annonce_id: annonce.id, quantite: 1 });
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

          <button
            type="button"
            className="listing__cart"
            aria-label={`Ajouter ${annonce.titre} au panier`}
            onClick={handleCartClick}
            disabled={isPending} // On désactive pendant le chargement
          >
            {isPending ? <Icon name="loader" className="ui-spinner" /> : <Icon name="shopping_cart" size={18} />}
          </button>
        </div>
      </div>
    </article>
  );
}