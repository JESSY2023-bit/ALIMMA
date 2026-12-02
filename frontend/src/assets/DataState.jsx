import { FormAlert } from "../ui";

/** Lignes grises de chargement. */
export function SkeletonRows({ count = 6, height = 52, label = "Chargement" }) {
  return (
    <div className="adm-stack" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }, (_, i) => <div key={i} className="skeleton" style={{ height }} />)}
    </div>
  );
}

/**
 * Affiche l’état d’une requête : erreur (seulement s’il n’y a AUCUNE donnée en cache), chargement,
 * liste vide, ou le contenu. Un échec de rafraîchissement en arrière-plan ne remplace jamais les données déjà affichées.
 */
export default function DataState({ isPending, isError, hasData, onRetry, retrying, errorMessage = "Impossible de charger les données.", skeleton, isEmpty = false, empty = null, children }) {
  if (isError && !hasData) return <FormAlert message={errorMessage} onRetry={onRetry} retrying={retrying} />;
  if (isPending) return skeleton ?? <SkeletonRows />;
  if (isEmpty) return empty;
  return children;
}
