/** Histogramme simple (CSS). data : [{ label, value }] — la dernière barre est mise en avant. */
export default function BarChart({ data, ariaLabel, unit = "commandes" }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => data[Math.round(p * (data.length - 1))]?.label);
  return (
    <figure className="adm-chart">
      <div className="adm-chart__bars" role="img" aria-label={ariaLabel}>
        {data.map((d, i) => (
          <span key={`${d.label}-${i}`} className="adm-chart__bar" data-last={i === data.length - 1 || undefined}
            style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }} title={`${d.label} : ${d.value} ${unit}`} />
        ))}
      </div>
      <div className="adm-chart__axis" aria-hidden="true">{ticks.map((t, i) => <span key={i}>{t}</span>)}</div>
    </figure>
  );
}
