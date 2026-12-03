// import { useParams, Link } from 'react-router-dom';
// import { useAnnonceDetail, useSimilarAnnonces } from '../hooks/useAnnonceDetail';
// import AnnonceGallery from '../components/annonce/AnnonceGallery';
// import PurchasePanel from '../components/annonce/PurchasePanel';
// import SellerCard from '../components/annonce/SellerCard';


// import AnnonceCard from '../components/home/AnnonceCard';
// import SearchBar from '../components/ui/SearchBar';
// import { Icon } from '../components/ui/Icon';
// import { Button } from '../components/ui/button';

// export default function AnnonceDetail() {
//   const { id } = useParams();
//   const { data: annonce, isLoading, isError } = useAnnonceDetail(id);
//   const { data: similarData } = useSimilarAnnonces(annonce?.categorie_id, id);

//   // États de chargement
//   if (isLoading) return <div className="site-wrap page" style={{ textAlign: 'center', padding: '80px' }}><Icon name="loader" /> Chargement de l'annonce...</div>;
//   if (isError || !annonce) return <div className="site-wrap page" style={{ textAlign: 'center', padding: '80px' }}>Annonce introuvable.</div>;

//   return (
//     <div className="site-wrap page">
//       {/* Fil d'ariane */}
//       <div className="ui-crumb" style={{ marginBottom: '24px' }}>
//         <Link to="/">Accueil</Link> <Icon name="chevron_right" size={16} />
//         <span>{annonce.categorie?.nom || 'Catégorie'}</span> <Icon name="chevron_right" size={16} />
//         <span aria-current="page">{annonce.titre}</span>
//       </div>

//       {/* ✨ Recherche interne demandée */}
//       <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'center' }}>
//         <SearchBar placeholder={`Rechercher dans ${annonce.categorie?.nom || 'les annonces'}...`} />
//       </div>

//       {/* Contenu principal (2 colonnes) */}
//       <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px', alignItems: 'start' }}>
        
//         {/* Colonne de gauche : Galerie + Description */}
//         <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
//           <AnnonceGallery images={annonce.images} />
          
//           <div className="panel" style={{ padding: '24px' }}>
//             <h2 className="t-h3" style={{ marginBottom: '16px' }}>Description</h2>
//             <p className="t-corps" style={{ color: 'var(--texte-secondaire)', whiteSpace: 'pre-line' }}>
//               {annonce.description}
//             </p>
            
//             <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: 'var(--neutre-50)', padding: '16px', borderRadius: 'var(--rayon-md)' }}>
//               <div>
//                 <span className="t-legende muted">État</span>
//                 <p className="t-corps" style={{ fontWeight: 600 }}>{annonce.etat === 'neuf' ? 'Neuf' : 'Occasion'}</p>
//               </div>
//               <div>
//                 <span className="t-legende muted">Type de vente</span>
//                 <p className="t-corps" style={{ fontWeight: 600 }}>{annonce.type_vente === 'fixe' ? 'Prix fixe' : 'Enchère'}</p>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Colonne de droite : Panneau d'achat + Vendeur */}
//         <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
//           <PurchasePanel annonce={annonce} vendeur={annonce.vendeur} />
//           <SellerCard vendeur={annonce.vendeur} vendeurNom={annonce.vendeur_nom} />
//         </div>
//       </div>

//       {/* Annonces similaires */}
//       {similarData?.data && similarData.data.length > 0 && (
//         <div style={{ marginTop: '64px' }}>
//           <h2 className="t-h2" style={{ marginBottom: '24px' }}>Annonces similaires</h2>
//           <div className="annonces-grid">
//             {similarData.data.map((sim) => (
//               <AnnonceCard key={sim.id} annonce={sim} />
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }


import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAnnonceDetail, useSimilarAnnonces } from '../hooks/useAnnonceDetail';
import AnnonceGallery from '../components/annonce/AnnonceGallery';
import PurchasePanel from '../components/annonce/PurchasePanel';
import SellerCard from '../components/annonce/SellerCard';
import AnnonceCard from '../components/home/AnnonceCard';
import SearchBar from '../components/ui/SearchBar';
import { Icon } from '../components/ui/Icon';
import { api } from '../services/api'; // Pour l'appel de la vue

export default function AnnonceDetail() {
  const { id } = useParams();
  const { data: annonce, isLoading, isError } = useAnnonceDetail(id);
  const { data: similarData } = useSimilarAnnonces(annonce?.categorie_id, id);

  // ✅ Incrémentation des vues (si ton API le permet via un simple GET)
  useEffect(() => {
    if (annonce?.id) {
      // On fait un appel silencieux pour enregistrer la vue
      api.get(`/annonces/${annonce.id}`).catch(() => {}); 
    }
  }, [annonce?.id]);

  // États de chargement
  if (isLoading) {
    return (
      <div className="site-wrap page" style={{ textAlign: 'center', padding: '80px' }}>
        <Icon name="loader" className="ui-spinner" size={32} />
        <p className="t-petit" style={{ marginTop: '16px' }}>Chargement de l'annonce...</p>
      </div>
    );
  }
  
  if (isError || !annonce) {
    return (
      <div className="site-wrap page" style={{ textAlign: 'center', padding: '80px' }}>
        <Icon name="search_off" size={48} style={{ color: 'var(--neutre-300)' }} />
        <h2 className="t-h3" style={{ marginTop: '16px' }}>Annonce introuvable ou expirée.</h2>
        <Link to="/" className="ui-btn ui-btn--primary" style={{ marginTop: '24px' }}>Retour à l'accueil</Link>
      </div>
    );
  }

  return (
    <div className="site-wrap page">
      {/* Fil d'ariane */}
      <div className="ui-crumb" style={{ marginBottom: '24px' }}>
        <Link to="/">Accueil</Link> <Icon name="chevron_right" size={16} />
        <span>{annonce.categorie?.nom || 'Catégorie'}</span> <Icon name="chevron_right" size={16} />
        <span aria-current="page">{annonce.titre}</span>
      </div>

      {/* Recherche interne */}
      <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'center' }}>
        <SearchBar placeholder={`Rechercher dans ${annonce.categorie?.nom || 'les annonces'}...`} />
      </div>

      {/* Contenu principal (2 colonnes) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px', alignItems: 'start' }}>
        
        {/* Colonne de gauche : Galerie + Description */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          <AnnonceGallery key={annonce.id} images={annonce.images} />
          
          <div className="panel" style={{ padding: '24px' }}>
            <h2 className="t-h3" style={{ marginBottom: '16px' }}>Description</h2>
            <p className="t-corps" style={{ color: 'var(--texte-secondaire)', whiteSpace: 'pre-line' }}>
              {annonce.description}
            </p>
            
            <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: 'var(--neutre-50)', padding: '16px', borderRadius: 'var(--rayon-md)' }}>
              <div>
                <span className="t-legende muted">État</span>
                <p className="t-corps" style={{ fontWeight: 600 }}>{annonce.etat === 'neuf' ? 'Neuf' : 'Occasion'}</p>
              </div>
              <div>
                <span className="t-legende muted">Type de vente</span>
                <p className="t-corps" style={{ fontWeight: 600 }}>{annonce.type_vente === 'fixe' ? 'Prix fixe' : 'Enchère'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Colonne de droite : Panneau d'achat + Vendeur */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* PurchasePanel gère déjà l'ajout au panier via l'API */}
          <PurchasePanel annonce={annonce} vendeur={annonce.vendeur} />
          <SellerCard vendeur={annonce.vendeur} vendeurNom={annonce.vendeur_nom} />
        </div>
      </div>

      {/* Annonces similaires */}
      {similarData?.data && similarData.data.length > 0 && (
        <div style={{ marginTop: '64px' }}>
          <h2 className="t-h2" style={{ marginBottom: '24px' }}>Annonces similaires</h2>
          <div className="annonces-grid">
            {similarData.data.map((sim) => (
              <AnnonceCard key={sim.id} annonce={sim} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
