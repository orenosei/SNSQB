import { useEffect, useRef } from "react";
import { AlertTriangle, X } from "lucide-react";
import { restoreFocus } from "../lib/focus";
import { ErrorNotice } from "./Feedback";

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog?.showModal();
    cancelButton.current?.focus();
    return () => {
      dialog?.close();
      restoreFocus(previous);
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="dialog-heading">
        <span className="welcome-icon">
          <AlertTriangle size={24} />
        </span>
        <button
          type="button"
          className="x-icon-btn"
          aria-label="Đóng xác nhận"
          disabled={pending}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-description">{description}</p>
      {error && <ErrorNotice message={error} />}
      <div className="form-actions">
        <button
          type="button"
          ref={cancelButton}
          className="button button-secondary"
          disabled={pending}
          onClick={onClose}
        >
          Hủy
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? "Đang xử lý…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
