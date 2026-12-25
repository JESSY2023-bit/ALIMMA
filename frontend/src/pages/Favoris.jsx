// « Mes favoris » (D3) : annonces mises de côté, encore en vente.
// Une annonce vendue ou retirée disparaît d'elle-même de la liste (filtre du backend).
import { Link } from 'react-router-dom';
import AnnonceCard from '../components/home/AnnonceCard';
import { EmptyState, Icon } from '../components/ui';
import { useFavoris } from '../hooks/useFavoris';

export default function Favoris() {
  const { data: favoris = [], isLoading, isError, refetch } = useFavoris();

  return (
    <div className="site-wrap page">
      <h1 className="t-h1" style={{ marginBottom: 'var(--espace-2)' }}>Mes favoris</h1>
      <p className="t-petit muted" style={{ marginBottom: 'var(--espace-6)' }}>
        Les annonces que vous avez mises de côté. Une annonce vendue disparaît de cette liste.
      </p>

      {isLoading && <div className="panel" style={{ padding: 'var(--espace-8)', textAlign: 'center' }}><Icon name="progress_activity" size={28} /></div>}

      {isError && (
        <EmptyState icon="error" title="Impossible de charger vos favoris." action={<button type="button" className="ui-btn ui-btn--secondary" onClick={() => refetch()}>Réessayer</button>}>
          Vérifiez votre connexion puis réessayez.
        </EmptyState>
      )}

      {!isLoading && !isError && favoris.length === 0 && (
        <EmptyState icon="favorite" title="Aucun favori pour le moment" action={<Link to="/" className="ui-btn ui-btn--primary">Parcourir les annonces</Link>}>
          Touchez le cœur d’une annonce pour la retrouver ici.
        </EmptyState>
      )}

      {favoris.length > 0 && (
        <div className="annonces-grid">
          {favoris.map((a) => <AnnonceCard key={a.id} annonce={a} />)}
        </div>
      )}
    </div>
  );
}
