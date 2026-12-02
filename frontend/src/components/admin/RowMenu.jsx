import { useEffect, useRef, useState } from "react";
import { Icon, IconButton } from "../ui";

/** Menu « ⋮ » d’une ligne. items : [{ label, icon, onClick, danger }] */
export default function RowMenu({ items, label = "Actions" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="adm-rowmenu" ref={ref}>
      <IconButton icon="more_vert" variant="ghost" aria-label={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className="adm-rowmenu__list" role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" data-danger={it.danger || undefined} onClick={() => { setOpen(false); it.onClick(); }}>
              {it.icon && <Icon name={it.icon} size={20} />} {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
