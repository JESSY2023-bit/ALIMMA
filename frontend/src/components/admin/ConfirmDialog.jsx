// import { useEffect, useRef } from "react";
// import { createPortal } from "react-dom";
// import { Button, Icon } from "../ui";

// /** Boîte de confirmation. tone : "danger" | "primary". */
// export default function ConfirmDialog({ open, title, children, confirmLabel = "Confirmer", cancelLabel = "Annuler", onConfirm, onCancel, pending = false, tone = "danger" }) {
//   const cancelRef = useRef(onCancel);
//   cancelRef.current = onCancel;
//   const ref = useRef(null);

//   useEffect(() => {
//     if (!open) return undefined;
//     const onKey = (e) => { if (e.key === "Escape") cancelRef.current?.(); };
//     document.addEventListener("keydown", onKey);
//     ref.current?.focus();
//     return () => document.removeEventListener("keydown", onKey);
//   }, [open]);

//   if (!open) return null;
//   return createPortal(
//     <div className="adm-modal" role="alertdialog" aria-modal="true" aria-label={title}>
//       <button type="button" className="adm-drawer__backdrop" tabIndex={-1} aria-label="Annuler" onClick={pending ? undefined : onCancel} />
//       <div ref={ref} tabIndex={-1} className="adm-modal__box">
//         <span className="adm-modal__icon" data-tone={tone}><Icon name={tone === "danger" ? "warning" : "help"} filled size={28} /></span>
//         <h2 className="t-h3">{title}</h2>
//         <p>{children}</p>
//         <div className="adm-modal__actions">
//           <Button variant="tertiary" onClick={onCancel} disabled={pending}>{cancelLabel}</Button>
//           <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={pending} loadingLabel="Veuillez patienter…">{confirmLabel}</Button>
//         </div>
//       </div>
//     </div>,
//     document.body,
//   );
// }


import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button, Icon } from "../ui";

/** Boîte de confirmation. tone : "danger" | "primary". */
export default function ConfirmDialog({ open, title, children, confirmLabel = "Confirmer", cancelLabel = "Annuler", onConfirm, onCancel, pending = false, tone = "danger" }) {
  const cancelRef = useRef(onCancel);
  const ref = useRef(null);

  // ✅ On synchronise la ref dans un effet, pas pendant le render
  useEffect(() => {
    cancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") cancelRef.current?.(); };
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="adm-modal" role="alertdialog" aria-modal="true" aria-label={title}>
      <button type="button" className="adm-drawer__backdrop" tabIndex={-1} aria-label="Annuler" onClick={pending ? undefined : onCancel} />
      <div ref={ref} tabIndex={-1} className="adm-modal__box">
        <span className="adm-modal__icon" data-tone={tone}><Icon name={tone === "danger" ? "warning" : "help"} filled size={28} /></span>
        <h2 className="t-h3">{title}</h2>
        <p>{children}</p>
        <div className="adm-modal__actions">
          <Button variant="tertiary" onClick={onCancel} disabled={pending}>{cancelLabel}</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={pending} loadingLabel="Veuillez patienter…">{confirmLabel}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}