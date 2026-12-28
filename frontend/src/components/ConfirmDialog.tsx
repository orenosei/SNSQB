import { useContext, useEffect, useId, useRef, useState } from "react";
import { restoreFocus } from "../lib/focus";
import { closestOverlay, OverlayContext, showNativeOverlay } from "../lib/overlay";
import { ErrorNotice } from "./Feedback";

type ConfirmAction = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
  onConfirm: () => void;
};

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Hủy",
  tone = "danger",
  pending = false,
  error,
  onConfirm,
  onClose,
  returnFocus,
}: ConfirmAction & {
  pending?: boolean;
  error?: string;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null | undefined;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const parentRef = useContext(OverlayContext);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = returnFocus?.() ?? document.activeElement;
    const parent = parentRef?.current ?? closestOverlay(dialog.parentElement) ?? closestOverlay(previous);
    const close = showNativeOverlay(dialog, parent);
    cancelButton.current?.focus();
    return () => {
      close();
      restoreFocus(previous);
    };
  }, [parentRef, returnFocus]);
  useEffect(() => {
    if (pending) ref.current?.focus();
    else if (document.activeElement === ref.current) cancelButton.current?.focus();
  }, [pending]);
  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-busy={pending || undefined}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!pending) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!pending) onClose();
          return;
        }
        if (event.key !== "Tab") return;
        event.stopPropagation();
        if (pending) {
          event.preventDefault();
          return;
        }
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div className="confirm-dialog-body">
        <p id={`${id}-description`}>{description}</p>
        {error && <ErrorNotice message={error} />}
      </div>
      <footer className="confirm-dialog-actions">
        <button
          type="button"
          ref={cancelButton}
          className="button button-secondary"
          disabled={pending}
          onClick={onClose}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`button ${tone === "danger" ? "button-danger" : "button-primary"}`}
          disabled={pending}
          onClick={() => { if (!pending) onConfirm(); }}
        >
          {pending ? "Đang xử lý…" : confirmLabel}
        </button>
      </footer>
    </dialog>
  );
}

export function useConfirmAction() {
  const [action, request] = useState<ConfirmAction>();
  const dialog = action && <ConfirmDialog {...action}
    onClose={() => request(undefined)}
    onConfirm={() => {
      request(undefined);
      action.onConfirm();
    }} />;
  return { request, dialog };
}

export const discardConfirmation = {
  title: "Bỏ thay đổi chưa lưu?",
  description: "Các thay đổi chưa lưu sẽ bị mất khi bạn rời khỏi biểu mẫu.",
  confirmLabel: "Bỏ thay đổi",
  cancelLabel: "Tiếp tục chỉnh sửa",
};

export function useDiscardConfirmation(dirty: boolean, discard: () => void) {
  const { request, dialog } = useConfirmAction();
  return {
    close: () => {
      if (!dirty) return discard();
      request({ ...discardConfirmation, onConfirm: discard });
    },
    dialog,
  };
}
