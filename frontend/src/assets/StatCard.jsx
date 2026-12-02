import { Icon } from "../ui";

/** Indicateur chiffré. tone : "primary" | "info" | "success" | "gold". delta : variation en % (facultatif). */
export default function StatCard({ label, value, unit, delta, icon, tone = "primary" }) {
  return (
    <article className="adm-stat">
      <div className="adm-stat__top">
        <p>{label}</p>
        {icon && <span className="adm-stat__icon" data-tone={tone}><Icon name={icon} size={22} /></span>}
      </div>
      <p className="adm-stat__value">{value}{unit && <small>{unit}</small>}</p>
      {delta !== undefined && (
        <p className="adm-stat__delta" data-up={delta >= 0}>
          <Icon name={delta >= 0 ? "trending_up" : "trending_down"} size={18} />
          {delta >= 0 ? "+" : ""}{String(delta).replace(".", ",")} % <span>vs période précédente</span>
        </p>
      )}
    </article>
  );
}
