// Panneau d'achat de la fiche annonce (D-032 v2) : prix, bouton « Acheter en
// sécurité » (achat direct, une commande = une annonce), garanties du paiement protégé.
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/button';
import { useAuthContext } from '../../hooks/useAuthContext';
import { formatFcfa } from '../../utils/checkout';
import { timeAgo } from '../../utils/format';
import { raisonBlocageAchat } from '../../utils/achat';
import BoutonFavori from './BoutonFavori';
import ContactVendeur from './ContactVendeur';

export default function PurchasePanel({ annonce }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, peutAcheter } = useAuthContext();
  const blocage = raisonBlocageAchat(annonce, user, peutAcheter);
  const lieu = [annonce.quartier, annonce.ville].filter(Boolean).join(', ');

  const acheter = () => {
    const tunnel = `/commander/${annonce.id}`;
    // Visiteur : on passe par la connexion, puis retour direct au tunnel.
    if (!user) navigate('/login', { state: { from: { pathname: tunnel } } });
    else navigate(tunnel, { state: { from: location.pathname } });
  };

  return (
    <aside className="panel purchase" aria-label="Acheter cette annonce">
      <div className="purchase__badges">
        <span className="ui-badge" data-tone="neutral">{annonce.etat === 'neuf' ? 'Neuf' : 'Occasion'}</span>
        {blocage ? (
          <span className="ui-badge" data-tone="warning"><Icon name="schedule" size={14} /> Indisponible</span>
        ) : (
          <span className="ui-badge" data-tone="success"><Icon name="check_circle" size={14} /> Disponible</span>
        )}
      </div>

      <div className="purchase__head">
        <h1 className="t-h2 purchase__title">{annonce.titre}</h1>
        <BoutonFavori annonce={annonce} className="purchase__fav" size={22} />
      </div>
      <p className="t-petit muted purchase__meta">
        <Icon name="location_on" size={16} /> {lieu || 'Cameroun'}
        {annonce.date_publication && <> · publiée {timeAgo(annonce.date_publication)}</>}
        {' · '}{annonce.nb_vues ?? 0} vues
      </p>

      <p className="t-display purchase__price">
        {formatFcfa(annonce.prix).replace(' FCFA', '')} <small>FCFA</small>
      </p>

      <Button variant="purchase" size="lg" fullWidth onClick={acheter} disabled={Boolean(blocage)}>
        <Icon name="verified_user" /> Acheter en sécurité
      </Button>
      {blocage && <p className="t-petit purchase__blocage" role="note">{blocage}</p>}
      {/* Contact seulement si l'annonce est en vente (sinon l'API répond 404). */}
      {!annonce.statut || annonce.statut === 'active' ? <ContactVendeur annonce={annonce} /> : null}

      <div className="purchase__protect">
        <Icon name="verified_user" filled />
        <div>
          <strong>Paiement protégé ALIMMA</strong>
          <p className="t-petit">Le vendeur n’est payé qu’après votre confirmation de réception.</p>
        </div>
      </div>

      <ul className="purchase__list">
        <li><Icon name="local_shipping" /> <span><strong>Main propre</strong> ou <strong>livraison par le vendeur</strong>, à convenir dans le tunnel.</span></li>
        <li><Icon name="payments" /> <span><strong>MTN MoMo ou Orange Money</strong> : argent bloqué jusqu’à la réception. Paiement à la livraison possible.</span></li>
      </ul>
    </aside>
  );
}
