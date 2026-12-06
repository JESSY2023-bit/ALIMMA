// src/components/annonce/AnnonceCard.jsx — carte annonce (grille et liste) : photo, favori, note vendeur, prix, lieu, ajout panier.
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon, useToast } from '../ui';
import { useAuthContext } from '../../hooks/useAuthContext';
import { useAddToPanier } from '../../hooks/usePanier';
import { fixImageUrl } from '../../utils/image';
import { formatFcfa } from '../../utils/checkout';

export default function AnnonceCard({ annonce, layout = 'grid' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user } = useAuthContext();
  const addToPanier = useAddToPanier();
  if (!annonce) return null;

  const img = fixImageUrl(annonce.images?.[0]) || 'https://placehold.co/400x400?text=ALIMMA';
  const note = Number(annonce.vendeur_note_moyenne);
  const lieu = [annonce.quartier, annonce.ville].filter(Boolean).join(', ') || 'Cameroun';
  const isAuction = annonce.type_vente === 'enchere';
  const href = `/annonces/${annonce.id}`;

  const ajouter = () => {
    if (!user) { navigate('/login', { state: { from: location.pathname + location.search } }); return; }
    addToPanier.mutate(
      { annonce_id: annonce.id, quantite: 1 },
      {
        onSuccess: () => toast.success('Ajouté au panier.'),
        onError: (e) => toast.error(e.response?.data?.message || 'Ajout au panier impossible.'),
      }
    );
  };

  return (
    <article className={`ac ac--${layout}`}>
      <div className="ac__media">
        <Link to={href} tabIndex={-1} aria-hidden="true">
          <img src={img} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = 'https://placehold.co/400x400?text=ALIMMA'; }} />
        </Link>
        {annonce.etat === 'neuf' && <span className="ac__tag ac__tag--new">Neuf</span>}
        {isAuction && <span className="ac__tag ac__tag--auction">Enchère</span>}
        <button type="button" className="ac__fav" aria-label="Ajouter aux favoris"><Icon name="favorite" size={20} /></button>
      </div>

      <div className="ac__body">
        <h3 className="ac__title"><Link to={href}>{annonce.titre}</Link></h3>
        {Number.isFinite(note) && note > 0 && (
          <p className="ac__rating"><Icon name="star" filled size={14} /> <strong>{note.toFixed(1).replace('.', ',')}</strong></p>
        )}
        <p className="ac__price">{formatFcfa(annonce.prix).replace(' FCFA', '')} <small>FCFA</small></p>
        <p className="ac__place"><Icon name="location_on" size={14} /> {lieu}</p>
        {!isAuction && (
          <button type="button" className="ac__cart" aria-label={`Ajouter « ${annonce.titre} » au panier`} onClick={ajouter} disabled={addToPanier.isPending}>
            <Icon name="add_shopping_cart" size={20} />
          </button>
        )}
      </div>
    </article>
  );
}
