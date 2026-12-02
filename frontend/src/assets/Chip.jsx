/** Filtre à bascule (aria-pressed). count : nombre à droite · onRemove : affiche une croix. */
export default function Chip({ active, count, onClick, onRemove, children }) {
  return (
    <button type="button" className="adm-chip" aria-pressed={active} onClick={onClick}>
      {children}
      {count !== undefined && count !== null && <span className="adm-chip__count">{count}</span>}
      {onRemove && <span className="adm-chip__x" aria-hidden="true">×</span>}
    </button>
  );
}
