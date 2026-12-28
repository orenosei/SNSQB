import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { restoreFocus } from "../../../lib/focus";
import { closestOverlay, dimOverlay, OverlayContext, registerOverlay } from "../../../lib/overlay";

export function TeachingDialog({ title, titleIcon, children, onClose, pending, reviewClassName, className }: {
  title: string;
  titleIcon?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  pending?: boolean;
  reviewClassName?: string;
  className?: string;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const parentRef = useContext(OverlayContext);
  const [opener] = useState(() => document.activeElement);
  const [parent] = useState(() => parentRef?.current ?? closestOverlay(opener));
  const nativeHost = parent?.closest("dialog[open]") ?? undefined;
  useLayoutEffect(() => dimOverlay(parent), [parent]);
  const attachContent = useCallback((surface: HTMLDivElement | null) => {
    contentRef.current = surface;
    if (surface) return registerOverlay(surface);
  }, []);
  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <DialogPrimitive.Portal container={nativeHost}>
        <DialogPrimitive.Overlay data-overlay-nested={parent ? "" : undefined}
          className={`teaching-dialog-overlay${reviewClassName ? " moderation-dialog-overlay" : ""}`} />
        <DialogPrimitive.Content ref={attachContent} data-overlay-surface="" aria-describedby={undefined} className={`teaching-dialog-content${reviewClassName ? ` moderation-dialog ${reviewClassName}` : ""}${className ? ` ${className}` : ""}`}
          onPointerDownOutside={event => event.preventDefault()}
          onEscapeKeyDown={event => {
            const targetOverlay = event.target instanceof Element ? closestOverlay(event.target) : null;
            if (pending || (targetOverlay && targetOverlay !== contentRef.current) ||
              ((reviewClassName || className) && (event.target as Element | null)?.closest?.('[role="combobox"][aria-expanded="true"]'))) {
              event.preventDefault();
            }
          }}
          onCloseAutoFocus={event => {
            if (restoreFocus(opener)) event.preventDefault();
          }}>
          <header className={reviewClassName ? "modal-title" : "teaching-dialog-header"}>
            <DialogPrimitive.Title>{titleIcon}{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="x-icon-btn" aria-label="Đóng hộp thoại" disabled={pending}>
              <X size={19} aria-hidden="true" />
            </DialogPrimitive.Close>
          </header>
          <OverlayContext.Provider value={contentRef}>{children}</OverlayContext.Provider>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
