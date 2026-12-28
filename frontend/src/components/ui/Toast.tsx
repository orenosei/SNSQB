import { createPortal } from "react-dom";
import { activeOverlay, subscribeOverlay } from "../../lib/overlay";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "info" | "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  show: (message: string, kind?: ToastKind) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  show: () => undefined,
  success: () => undefined,
  error: () => undefined,
});

export function useToast() {
  return useContext(ToastContext);
}

function ToastPill({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const startTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onDismiss(item.id), 3500);
  }, [item.id, onDismiss]);

  useEffect(() => {
    startTimer();
    return () => clearTimeout(timerRef.current);
  }, [startTimer]);

  return (
    <div
      className={`x-toast x-toast-${item.kind}`}
      role="status"
      aria-live="polite"
      onMouseEnter={() => clearTimeout(timerRef.current)}
      onMouseLeave={startTimer}
    >
      {item.kind === "success" ? (
        <CheckCircle2 size={17} aria-hidden="true" />
      ) : item.kind === "error" ? (
        <AlertCircle size={17} aria-hidden="true" />
      ) : (
        <Info size={17} aria-hidden="true" />
      )}
      <span>{item.message}</span>
      <button
        type="button"
        className="x-toast-close"
        aria-label="Đóng thông báo"
        onClick={() => {
          clearTimeout(timerRef.current);
          onDismiss(item.id);
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const overlay = useSyncExternalStore(subscribeOverlay, activeOverlay, () => null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const node = document.createElement("div");
    // Radix must not hide this host while it moves from the previous overlay.
    node.setAttribute("data-radix-aria-hidden-exclude", "");
    setHost(node);
    return () => node.remove();
  }, []);
  useLayoutEffect(() => {
    if (host) (overlay ?? document.body).appendChild(host);
  }, [host, overlay]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setItems((prev) => [...prev.slice(-2), { id, message, kind }]);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (message: string) => show(message, "success"),
      error: (message: string) => show(message, "error"),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {host && items.length > 0 && createPortal(
        <div className="x-toast-viewport" aria-label="Thông báo nhanh">
          {items.map((item) => (
            <ToastPill key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>,
        host,
      )}
    </ToastContext.Provider>
  );
}
