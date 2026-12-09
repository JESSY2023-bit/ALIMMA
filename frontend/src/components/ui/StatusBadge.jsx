// Badge de statut (annonce, commande, litige, reversement) : icône + libellé,
// d'après la table de config/statuts.js.
import { Icon } from './Icon';
import { statutAnnonce, statutCommande, statutLitige, statutReversement } from '../../config/statuts';

const LECTEURS = { annonce: statutAnnonce, commande: statutCommande, litige: statutLitige, reversement: statutReversement };

export function StatusBadge({ type = 'commande', statut, label }) {
  const meta = (LECTEURS[type] ?? statutCommande)(statut);
  return (
    <span className="ui-badge" data-tone={meta.tone}>
      <Icon name={meta.icon} size={14} /> {label ?? meta.label}
    </span>
  );
}
