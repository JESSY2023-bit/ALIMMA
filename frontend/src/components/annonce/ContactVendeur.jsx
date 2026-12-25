// « Contacter le vendeur » (D-032) : le téléphone et le lien WhatsApp ne sont demandés
// au serveur qu'au clic (limite de 30 demandes par jour, contre la collecte des numéros).
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { Icon } from '../ui/Icon';
import { useAuthContext } from '../../hooks/useAuthContext';
import { fetchContactVendeur } from '../../services/annonceService';
import { apiMessage } from '../../utils/apiErrors';
import { formatTelephone } from '../../utils/phone';

// Messages par code HTTP : ceux du serveur sont génériques, on explique quoi faire.
const MESSAGES = {
  403: 'Vérifiez d’abord votre numéro de téléphone (code SMS) pour contacter un vendeur.',
  404: 'Cette annonce n’est plus en vente : le vendeur ne peut plus être contacté.',
  429: 'Vous avez contacté beaucoup de vendeurs aujourd’hui (30 au plus). Réessayez demain.',
};

export default function ContactVendeur({ annonce }) {
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [contact, setContact] = useState(null);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  // Le vendeur ne se contacte pas lui-même.
  if (user && user.id === annonce.vendeur_id) return null;

  const demander = async () => {
    // Visiteur : connexion d'abord, puis retour sur la fiche.
    if (!user) { navigate('/login', { state: { from: { pathname: location.pathname } } }); return; }
    setChargement(true);
    setErreur('');
    try {
      setContact(await fetchContactVendeur(annonce.id));
    } catch (e) {
      const statut = e?.response?.status;
      if (statut === 401) navigate('/login', { state: { from: { pathname: location.pathname } } });
      else setErreur(MESSAGES[statut] ?? apiMessage(e));
    } finally {
      setChargement(false);
    }
  };

  if (!contact) {
    return (
      <div className="contact-vendeur">
        <Button variant="secondary" size="lg" fullWidth onClick={demander} loading={chargement} loadingLabel="Un instant…">
          <Icon name="call" /> Contacter le vendeur
        </Button>
        {erreur && <p className="t-petit contact-vendeur__erreur" role="alert">{erreur}</p>}
      </div>
    );
  }

  return (
    <div className="contact-vendeur contact-vendeur--ouvert" aria-live="polite">
      <p className="contact-vendeur__qui">
        <strong>{contact.vendeur_nom}</strong>
        <span>{formatTelephone(contact.telephone)}</span>
      </p>
      <div className="contact-vendeur__actions">
        <a className="ui-btn ui-btn--secondary" href={`tel:${contact.telephone}`}><Icon name="call" /> Appeler</a>
        {contact.whatsapp_url && (
          <a className="ui-btn contact-vendeur__wa" href={contact.whatsapp_url} target="_blank" rel="noopener noreferrer">
            <Icon name="chat" /> WhatsApp
          </a>
        )}
      </div>
      <p className="t-petit muted">Pour être protégé, payez toujours avec « Acheter en sécurité », jamais directement au vendeur.</p>
    </div>
  );
}
