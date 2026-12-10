// Cœur « favori » d'une annonce (D3), branché sur l'API.
// Un visiteur est envoyé vers la connexion, puis revient sur la page.
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, useToast } from '../ui';
import { useAuthContext } from '../../hooks/useAuthContext';
import { useBasculerFavori, useEstFavori } from '../../hooks/useFavoris';
import { apiMessage } from '../../utils/apiErrors';

export default function BoutonFavori({ annonce, className = '', size = 20 }) {
  const { isAuthenticated } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const estFavori = useEstFavori(annonce?.id);
  const basculer = useBasculerFavori();

  const clic = (e) => {
    // La carte entière est souvent un lien : le clic sur le cœur ne doit pas l'ouvrir.
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    basculer.mutate({ annonce, favori: !estFavori }, {
      onError: (err) => toast.error(apiMessage(err, 'Favori non enregistré. Réessayez.')),
    });
  };

  return (
    <button
      type="button"
      className={`${className} ${estFavori ? 'is-on' : ''}`.trim()}
      aria-label={estFavori ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      aria-pressed={estFavori}
      onClick={clic}
    >
      <Icon name={estFavori ? 'favorite' : 'favorite_border'} size={size} filled={estFavori} />
    </button>
  );
}
