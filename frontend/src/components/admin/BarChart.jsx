/**
 * Histogramme simple (CSS). data : [{ label, value }] — la dernière barre est mise en avant.
 * Jusqu'à ~90 barres (courbe des commandes) : au-delà de 40, l'écart entre barres passe à 1 px
 * pour tenir sur un téléphone de 320 px. Le résumé texte sert aux lecteurs d'écran.
 */
export default function BarChart({ data, ariaLabel, unit = "commandes", className }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.5, 1].map((p) => data[Math.round(p * (data.length - 1))]?.label);
  return (
    <figure className={["adm-chart", className].filter(Boolean).join(" ")}>
      <div className="adm-chart__bars" role="img" aria-label={ariaLabel} data-dense={data.length > 40 || undefined}>
        {data.map((d, i) => (
          <span key={`${d.label}-${i}`} className="adm-chart__bar" data-last={i === data.length - 1 || undefined}
            data-vide={d.value === 0 || undefined}
            style={{ height: `${d.value === 0 ? 2 : Math.max(6, (d.value / max) * 100)}%` }} title={`${d.label} : ${d.value} ${unit}`} />
        ))}
      </div>
      <div className="adm-chart__axis" aria-hidden="true">{ticks.map((t, i) => <span key={i}>{t}</span>)}</div>
    </figure>
  );
}
