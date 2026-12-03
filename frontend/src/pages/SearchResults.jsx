// src/pages/SearchResults.jsx
import { useSearchParams, Link } from "react-router-dom";
import { useAnnonces } from "../hooks/useAnnonces";
import { Spinner, Icon } from "../components/ui";
// ⚠️ Vérifie le chemin exact de ton composant carte
//import { AnnonceCard } from "../components/annonce/AnnonceCard"; 
import AnnonceCard from "../components/annonce/AnnonceCard";

export default function SearchResults() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const categorie = searchParams.get("categorie") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);

  // Appel de l'API
  const { data, isLoading, isError } = useAnnonces({ 
    q, 
    categorie, 
    page, 
    par_page: 20 
  });

  if (isLoading) {
    return (
      <div className="page" style={{ display: 'flex', justifyContent: 'center', padding: '64px' }}>
        <Spinner /> <span style={{ marginLeft: '8px' }}>Recherche en cours…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="page">
        <div className="empty">
          <Icon name="error" size={48} />
          <p>Une erreur est survenue lors de la recherche.</p>
        </div>
      </div>
    );
  }

  // ✅ Gestion robuste de la pagination (Laravel retourne souvent { data: [...], total: 0 })
  // Si l'API utilise { data: { data: [...], meta: { total } } }, on s'adapte.
  const annonces = data?.data?.data || data?.data || [];
  const total = data?.total ?? data?.meta?.total ?? annonces.length;

  return (
    <div className="page">
      <div className="search-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <h1 className="t-h2">
          {total} annonce{total > 1 ? 's' : ''} {q ? `pour « ${q} »` : ""}
        </h1>
        <Link to={`/recherche-carte?${searchParams.toString()}`} className="ui-btn ui-btn--secondary">
          <Icon name="map" /> Voir sur la carte
        </Link>
      </div>

      {annonces.length === 0 ? (
        <div className="empty">
          <Icon name="search_off" size={48} />
          <p>Aucune annonce ne correspond à votre recherche.</p>
          <p className="muted">Essayez de modifier vos mots-clés ou d'enlever certains filtres.</p>
        </div>
      ) : (
        <div className="annonces-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '24px' }}>
          {annonces.map((annonce) => (
            // ✅ Utilisation de ton composant officiel AnnonceCard
            <AnnonceCard key={annonce.id} annonce={annonce} />
          ))}
        </div>
      )}
    </div>
  );
}