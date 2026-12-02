/** Sélecteur segmenté (ex. 7 jours / 30 jours / 12 mois). options : [{ id, label }] */
export default function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div className="adm-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}
