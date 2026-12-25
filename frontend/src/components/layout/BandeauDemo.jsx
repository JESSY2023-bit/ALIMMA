// Bandeau « Démo » en haut de chaque écran sur la démo hébergée
// (GET /parametres/publics → mode_demo). Rappelle que paiements et SMS sont simulés.
import { useParametresPublics } from '../../hooks/useParametres';
import { Icon } from '../ui';

export default function BandeauDemo() {
  const { data } = useParametresPublics();
  if (!data?.mode_demo) return null;
  return (
    <div className="bandeau-demo" role="note">
      <Icon name="science" size={16} /> Démo ALIMMA : paiements et SMS simulés, aucune somme réelle n’est débitée.
    </div>
  );
}
