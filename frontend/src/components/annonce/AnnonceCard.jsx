// src/components/annonce/AnnonceCard.jsx
import { Link } from "react-router-dom";
import { Icon } from "../ui"; // Assure-toi que le chemin vers ui est correct
import { fixImageUrl } from "../../utils/image"; // Ton utilitaire d'image

export default function AnnonceCard({ annonce }) {
  if (!annonce) return null;

  // Gestion de l'image principale
  const imageUrl = annonce.images && annonce.images.length > 0 
    ? fixImageUrl(annonce.images[0]) 
    : 'https://placehold.co/400x400?text=ALIMMA';

  // Formatage du prix
  const prix = annonce.prix ? Number(annonce.prix).toLocaleString('fr-FR') : '—';

  return (
    <article className="listing">
      {/* Média */}
      <div className="listing__media">
        <img 
          src={imageUrl} 
          alt={annonce.titre} 
          loading="lazy" 
          onError={(e) => { e.target.src = 'https://placehold.co/400x400?text=Image+Indisponible'; }}
        />
        
        {/* Bouton Favoris (statique pour l'instant) */}
        <button type="button" className="listing__fav" aria-label="Ajouter aux favoris">
          <Icon name="favorite" size={20} />
        </button>

        {/* Badge "Vendu" ou "Neuf" */}
        {annonce.etat === 'neuf' && (
          <span className="listing__sold" style={{ background: 'var(--etat-succes)' }}>Neuf</span>
        )}
      </div>

      {/* Corps de la carte */}
      <div className="listing__body">
        <h3 className="listing__title">
          <Link to={`/annonce/${annonce.id}`}>{annonce.titre}</Link>
        </h3>
        
        <div className="listing__price">
          {prix} <small>FCFA</small>
        </div>

        <div className="listing__meta">
          <Icon name="location_on" size={14} />
          {annonce.ville || annonce.quartier || 'Cameroun'}
        </div>
      </div>
    </article>
  );
}