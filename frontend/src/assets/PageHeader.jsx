import { Badge } from "../ui";

/** Badge à placer à côté d’un titre quand la page utilise des données de démonstration. */
export function DemoBadge() {
  return <span className="adm-demo"><Badge tone="warning" icon="science">Données de démonstration</Badge></span>;
}

/** En-tête de page : surtitre, titre, sous-titre, badge et boutons d’action à droite. */
export default function PageHeader({ eyebrow, title, subtitle, actions, badge }) {
  return (
    <header className="adm-pagehead">
      <div>
        {eyebrow && <p className="t-surtitre adm-muted">{eyebrow}</p>}
        <h1 className="adm-h1">{title} {badge}</h1>
        {subtitle && <p className="adm-sub">{subtitle}</p>}
      </div>
      {actions && <div className="adm-pagehead__actions">{actions}</div>}
    </header>
  );
}
