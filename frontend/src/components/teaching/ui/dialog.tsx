import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { restoreFocus } from "../../../lib/focus";

export function TeachingDialog({ title, titleIcon, children, onClose, pending, reviewClassName, className }: {
  title: string;
  titleIcon?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  pending?: boolean;
  reviewClassName?: string;
  className?: string;
}) {
  const returnFocus = useRef(document.activeElement);
  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={`teaching-dialog-overlay${reviewClassName ? " moderation-dialog-overlay" : ""}`} />
        <DialogPrimitive.Content aria-describedby={undefined} className={`teaching-dialog-content${reviewClassName ? ` moderation-dialog ${reviewClassName}` : ""}${className ? ` ${className}` : ""}`}
          onPointerDownOutside={event => event.preventDefault()}
          onEscapeKeyDown={event => {
            if (pending || (event.target as Element | null)?.closest?.(".confirm-dialog") ||
              ((reviewClassName || className) && (event.target as Element | null)?.closest?.('[role="combobox"][aria-expanded="true"]'))) {
              event.preventDefault();
            }
          }}
          onCloseAutoFocus={event => {
            if (restoreFocus(returnFocus.current)) event.preventDefault();
          }}>
          <header className={reviewClassName ? "modal-title" : "teaching-dialog-header"}>
            <DialogPrimitive.Title>{titleIcon}{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="x-icon-btn" aria-label="Đóng hộp thoại" disabled={pending}>
              <X size={19} aria-hidden="true" />
            </DialogPrimitive.Close>
          </header>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
