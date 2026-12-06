// import { useEffect, useRef } from "react";
// import { createPortal } from "react-dom";
// import { IconButton } from "../ui";

// /**
//  * Panneau latéral (placement "right" | "left") ou feuille du bas ("bottom").
//  * Échap et clic sur le fond ferment ; le défilement de la page est bloqué ; le focus entre dans le panneau.
//  */
// export default function Drawer({ open, onClose, title, placement = "right", hideHeader = false, panelClassName = "", footer, children }) {
//   const closeRef = useRef(onClose);
//   closeRef.current = onClose;
//   const panelRef = useRef(null);

//   useEffect(() => {
//     if (!open) return undefined;
//     const onKey = (e) => { if (e.key === "Escape") closeRef.current?.(); };
//     const previous = document.body.style.overflow;
//     document.body.style.overflow = "hidden";
//     document.addEventListener("keydown", onKey);
//     panelRef.current?.focus();
//     return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
//   }, [open]);

//   if (!open) return null;
//   return createPortal(
//     <div className="adm-drawer" data-placement={placement} role="dialog" aria-modal="true" aria-label={title}>
//       <button type="button" className="adm-drawer__backdrop" tabIndex={-1} aria-label="Fermer" onClick={onClose} />
//       <div ref={panelRef} tabIndex={-1} className={`adm-drawer__panel ${panelClassName}`}>
//         {!hideHeader && (
//           <header className="adm-drawer__head">
//             <h2 className="t-h3">{title}</h2>
//             <IconButton icon="close" aria-label="Fermer" onClick={onClose} />
//           </header>
//         )}
//         <div className="adm-drawer__body">{children}</div>
//         {footer && <footer className="adm-drawer__foot">{footer}</footer>}
//       </div>
//     </div>,
//     document.body,
//   );
// }


import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "../ui";

export default function Drawer({ open, onClose, title, placement = "right", hideHeader = false, panelClassName = "", footer, children }) {
  const closeRef = useRef(onClose);
  const panelRef = useRef(null);

  // ✅ Mise à jour du ref dans un effet (pas pendant le render)
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") closeRef.current?.(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="adm-drawer" data-placement={placement} role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="adm-drawer__backdrop" tabIndex={-1} aria-label="Fermer" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className={`adm-drawer__panel ${panelClassName}`}>
        {!hideHeader && (
          <header className="adm-drawer__head">
            <h2 className="t-h3">{title}</h2>
            <IconButton icon="close" aria-label="Fermer" onClick={onClose} />
          </header>
        )}
        <div className="adm-drawer__body">{children}</div>
        {footer && <footer className="adm-drawer__foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}