// // src/components/home/HeroBanner.jsx — bannière d'accueil avec recherche.
// // Responsive (styles/achat.css, classes hero-*) : sur téléphone, le cercle décoratif
// // disparaît et le bouton passe sous le champ, pour garder un champ assez large.
// import { useState } from 'react';
// import { useNavigate } from 'react-router-dom';
// import { Button } from '../ui/button';
// import { Icon } from '../ui/Icon';

// export default function HeroBanner() {
//   const navigate = useNavigate();
//   const [q, setQ] = useState('');

//   // Même destination que la barre de recherche de l'en-tête.
//   const rechercher = (e) => {
//     e.preventDefault();
//     if (q.trim()) navigate(`/recherche?q=${encodeURIComponent(q.trim())}`);
//   };

//   return (
//     <div className="hero-banner">
//       <div className="hero-banner__texte">
//         <h1 className="t-display hero-banner__titre">Achetez et vendez en toute confiance au Cameroun</h1>
//         <p className="hero-banner__sous-titre">Des milliers d'annonces près de chez vous. Payez à la livraison.</p>

//         <form role="search" className="hero-banner__recherche" onSubmit={rechercher}>
//           <label className="hero-banner__champ">
//             <Icon name="search" />
//             <span className="sr-only">Rechercher une annonce</span>
//             <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="iPhone, frigo, pagne wax..." />
//           </label>
//           <Button type="submit" variant="purchase" size="md">Rechercher</Button>
//         </form>
//       </div>


//       <div style={{ position: 'relative', zIndex: 1, flex: '0 1 auto', display: 'flex', justifyContent: 'center' }}>
//         <div style={{
//           width: '200px', height: '200px', borderRadius: '50%',
//           background: 'rgba(255,255,255,0.1)', display: 'flex',
//           alignItems: 'center', justifyContent: 'center'
//         }}>
//           <Icon name="AnnonceCarding_bag" size={80} style={{ opacity: 0.8 }} />
//         </div>
//       <div className="hero-banner__deco" aria-hidden="true">
//         <Icon name="shopping_bag" size={80} />

//       </div>
//     </div>
//   );
// }



// src/components/home/HeroBanner.jsx
// Bannière d'accueil avec recherche.
// Responsive : sur téléphone, le cercle décoratif disparaît
// et le bouton passe sous le champ de recherche.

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

    const recherche = q.trim();

    if (recherche) {
      navigate(`/recherche?q=${encodeURIComponent(recherche)}`);
    }
  };

  return (
    <div className="hero-banner">
      <div className="hero-banner__texte">
        <h1 className="t-display hero-banner__titre">
          Achetez et vendez en toute confiance au Cameroun
        </h1>

        <p className="hero-banner__sous-titre">
          Des milliers d'annonces près de chez vous. Payez à la livraison.
        </p>

        <form
          role="search"
          className="hero-banner__recherche"
          onSubmit={rechercher}
        >
          <label className="hero-banner__champ">
            <Icon name="search" />

            <span className="sr-only">
              Rechercher une annonce
            </span>

            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="iPhone, frigo, pagne wax..."
            />
          </label>

          <Button type="submit" variant="purchase" size="md">
            Rechercher
          </Button>
        </form>
      </div>

      {/* Illustration décorative */}
      <div
        className="hero-banner__deco"
        aria-hidden="true"
      >
        <div
          style={{
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="shopping_bag" size={80} />
        </div>
      </div>
    </div>
  );
}
