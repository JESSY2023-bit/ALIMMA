// src/pages/SearchMap.jsx
import { useSearchParams } from "react-router-dom";
import { useAnnoncesCarte } from "../hooks/useAnnonces";
import { Spinner } from "../components/ui";

export default function SearchMap() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const categorie = searchParams.get("categorie") || "";
  
  // Valeurs par défaut pour Douala (à dynamiser avec la géolocalisation)
  const lat = 4.0511; 
  const lng = 9.7679;
  const rayon = 5000; // 5km

  const { data, isLoading } = useAnnoncesCarte({ 
    latitude: lat, 
    longitude: lng, 
    rayon, 
    q, 
    categorie 
  });

  if (isLoading) return <Spinner />;

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 64px)' }}>
      {/* Colonne de gauche : Liste des annonces */}
      <div style={{ width: '400px', overflowY: 'auto', padding: '16px' }}>
         <h2>{data?.length || 0} annonces dans cette zone</h2>
         {/* ... boucle sur data pour afficher les mini-cartes ... */}
      </div>
      
      {/* Colonne de droite : Carte */}
      <div style={{ flex: 1, background: '#e5e3df', position: 'relative' }}>
         {/* Intègre ici Leaflet ou Mapbox */}
         <div style={{ position: 'absolute', top: 16, left: 16, background: 'white', padding: '8px 16px', borderRadius: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
            Rechercher quand je déplace la carte
         </div>
      </div>
    </div>
  );
}