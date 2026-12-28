import { useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { restoreFocus } from "../lib/focus";
import { closestOverlay, OverlayContext, showNativeOverlay } from "../lib/overlay";

function focusableControls(dialog: HTMLDialogElement | null) {
  return Array.from(dialog?.querySelectorAll<HTMLElement>(
    "button, input, select, textarea, a[href], summary, [tabindex]",
  ) ?? []).filter(element =>
    closestOverlay(element) === dialog &&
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
  dismissOnBackdrop = false,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  pending?: boolean;
  dismissOnBackdrop?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const parentRef = useContext(OverlayContext);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement;
    const parent = parentRef?.current ?? closestOverlay(dialog.parentElement) ?? closestOverlay(previous);
    const close = showNativeOverlay(dialog, parent);
    const controls = focusableControls(dialog);
    (controls.find(control => control.hasAttribute("autofocus")) ?? controls[0])?.focus();
    return () => {
      close();
      restoreFocus(previous);
    };
  }, [parentRef]);
  return (
    <dialog
      ref={ref}
      className={`workspace-modal ${className}`}
      aria-label={title}
      aria-labelledby={titleId}
      aria-modal="true"
      onClick={event => {
        if (!dismissOnBackdrop || pending || event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        if (!pending) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab" || !(event.target instanceof Element) ||
          closestOverlay(event.target) !== event.currentTarget) return;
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
      <OverlayContext.Provider value={ref}>{children}</OverlayContext.Provider>
    </dialog>
  );
}
