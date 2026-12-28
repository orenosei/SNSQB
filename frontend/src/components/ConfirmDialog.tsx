import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { restoreFocus } from "../lib/focus";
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
}: ConfirmAction & {
  pending?: boolean;
  error?: string;
  onClose: () => void;
}) {
  const id = useId();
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
      data-tone={tone}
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
        }
        if (event.key !== "Tab") return;
        event.stopPropagation();
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
    >
      <header className="confirm-dialog-heading">
        <span className="confirm-dialog-icon" aria-hidden="true">
          {tone === "danger" ? <ShieldAlert size={21} /> : <AlertTriangle size={21} />}
        </span>
        <h2 id={`${id}-title`}>{title}</h2>
        <button
          type="button"
          className="x-icon-btn"
          aria-label="Đóng xác nhận"
          disabled={pending}
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>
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
          onClick={onConfirm}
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

export function useDiscardConfirmation(dirty: boolean, discard: () => void) {
  const { request, dialog } = useConfirmAction();
  return {
    close: () => {
      if (!dirty) return discard();
      request({
        title: "Bỏ thay đổi chưa lưu?",
        description: "Nội dung bạn vừa nhập sẽ bị mất khi rời khỏi biểu mẫu.",
        confirmLabel: "Bỏ thay đổi",
        cancelLabel: "Tiếp tục chỉnh sửa",
        onConfirm: discard,
      });
    },
    dialog,
  };
}
