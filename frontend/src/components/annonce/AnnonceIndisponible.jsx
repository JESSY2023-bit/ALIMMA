// Écran affiché quand une annonce ne peut pas être lue (fiche annonce et tunnel d'achat).
// 404 : l'annonce a été réservée, vendue ou retirée (le backend la masque aux tiers).
// Autre erreur (réseau, serveur) : on propose de réessayer.
import { Link } from 'react-router-dom';
import { Button, Icon } from '../ui';

export default function AnnonceIndisponible({ error, onRetry }) {
  const introuvable = !error || error?.response?.status === 404;
  return (
    <div className="site-wrap page annonce-indispo" role={introuvable ? undefined : 'alert'}>
      <Icon name={introuvable ? 'search_off' : 'cloud_off'} size={48} />
      <h1 className="t-h3">{introuvable ? 'Cette annonce n’est plus disponible' : 'Impossible de charger l’annonce'}</h1>
      <p>
        {introuvable
          ? 'Elle a peut-être déjà été réservée par un autre acheteur, vendue ou retirée par le vendeur.'
          : 'Vérifiez votre connexion internet, puis réessayez.'}
      </p>
      <div className="annonce-indispo__actions">
        {introuvable
          ? <Link to="/recherche" className="ui-btn ui-btn--primary">Voir d’autres annonces</Link>
          : <Button variant="primary" onClick={onRetry}>Réessayer</Button>}
        <Link to="/" className="ui-btn ui-btn--secondary">Retour à l’accueil</Link>
      </div>
    </div>
  );
}
