import { useEffect } from "react";
import { Icon } from "./Icon";

export default function ConfirmModal({
  isOpen,
  title = "Confirmation",
  message = "",
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  onConfirm,
  onCancel,
  isPending = false,
  variant = "default",
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isPending) {
        onCancel?.();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, isPending, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === "danger";

  return (
    <div
      className="confirm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => !isPending && onCancel?.()}
    >
      <div
        className="confirm-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="confirm-modal__header">
          <span
            className={`confirm-modal__icon ${
              isDanger ? "confirm-modal__icon--danger" : ""
            }`}
          >
            <Icon
              name={isDanger ? "warning" : "help"}
              size={22}
            />
          </span>
          <h2 id="confirm-modal-title" className="t-h3 confirm-modal__title">
            {title}
          </h2>
        </div>

        {message && (
          <p className="t-petit confirm-modal__message">
            {message}
          </p>
        )}

        <div className="confirm-modal__actions">
          <button
            type="button"
            className="ui-btn ui-btn--secondary"
            disabled={isPending}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            className={`ui-btn ${
              isDanger ? "ui-btn--danger" : "ui-btn--primary"
            }`}
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? "Traitement..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}