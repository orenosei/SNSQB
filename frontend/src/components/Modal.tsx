import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { restoreFocus } from "../lib/focus";

function focusableControls(dialog: HTMLDialogElement | null) {
  return Array.from(dialog?.querySelectorAll<HTMLElement>(
    "button, input, select, textarea, a[href], summary, [tabindex]",
  ) ?? []).filter(element =>
    (element.tabIndex >= 0 || element.tagName === "SUMMARY") &&
    !element.matches(":disabled") &&
    !element.closest("[inert], [hidden]") &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== "hidden",
  );
}

/** Native modal semantics include focus containment, inert background and Escape. */
export function Modal({
  title,
  children,
  onClose,
  pending = false,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  pending?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog?.showModal();
    const controls = focusableControls(dialog);
    (controls.find(control => control.hasAttribute("autofocus")) ?? controls[0])?.focus();
    return () => {
      dialog?.close();
      restoreFocus(previous);
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`workspace-modal ${className}`}
      aria-label={title}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = focusableControls(ref.current);
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <div className="modal-title">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="x-icon-btn"
          aria-label="Đóng hộp thoại"
          disabled={pending}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
