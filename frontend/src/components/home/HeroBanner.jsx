// src/components/home/HeroBanner.jsx — bannière d'accueil avec recherche.
// Responsive (styles/achat.css, classes hero-*) : sur téléphone, le cercle décoratif
// disparaît et le bouton passe sous le champ, pour garder un champ assez large.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { Icon } from '../ui/Icon';

export default function HeroBanner() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  // Même destination que la barre de recherche de l'en-tête.
  const rechercher = (e) => {
    e.preventDefault();
    if (q.trim()) navigate(`/recherche?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="hero-banner">
      <div className="hero-banner__texte">
        <h1 className="t-display hero-banner__titre">Achetez et vendez en toute confiance au Cameroun</h1>
        <p className="hero-banner__sous-titre">Des milliers d'annonces près de chez vous. Payez à la livraison.</p>

        <form role="search" className="hero-banner__recherche" onSubmit={rechercher}>
          <label className="hero-banner__champ">
            <Icon name="search" />
            <span className="sr-only">Rechercher une annonce</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="iPhone, frigo, pagne wax..." />
          </label>
          <Button type="submit" variant="purchase" size="md">Rechercher</Button>
        </form>
      </div>

      <div className="hero-banner__deco" aria-hidden="true">
        <Icon name="shopping_bag" size={80} />
      </div>
    </div>
  );
}
