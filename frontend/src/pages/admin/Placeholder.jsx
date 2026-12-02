// src/pages/admin/Placeholder.jsx — écran provisoire (section annoncée mais pas encore développée) et 404 du back-office
import { Link } from "react-router-dom";
import { EmptyState, Panel } from "../../components/ui";
import { PageHeader } from "../../components/admin";

export default function Placeholder({ title, icon = "construction", children = "Cette section arrive bientôt." }) {
  return (
    <>
      <PageHeader title={title} />
      <Panel anchor>
        <EmptyState icon={icon} title="Bientôt disponible" action={<Link to="/admin" className="ui-link">Retour au tableau de bord</Link>}>{children}</EmptyState>
      </Panel>
    </>
  );
}
