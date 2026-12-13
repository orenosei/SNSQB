import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function SelectMenu({
  id,
  value,
  onChange,
  options,
  placeholder = "Chọn…",
  ariaLabel,
  disabled = false,
  required = false,
  variant = "default",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  required?: boolean;
  variant?: "default" | "pill";
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    above: boolean;
  }>({ top: 0, left: 0, width: 0, maxHeight: 0, above: false });

  const selected = options.find((opt) => opt.value === value);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const targetHeight = Math.min(280, viewportHeight / 2, options.length * 42 + 10);
    const spaceBelow = viewportHeight - rect.bottom - 18;
    const spaceAbove = rect.top - 18;
    const above = spaceBelow < targetHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(0, Math.min(280, viewportHeight / 2, above ? spaceAbove : spaceBelow));
    const width = Math.min(Math.max(rect.width, 168), viewportWidth - 24);
    const left = Math.max(
      12,
      Math.min(rect.left, viewportWidth - width - 12),
    );
    const top = above ? rect.top - 6 : rect.bottom + 6;
    setCoords({ top, left, width, maxHeight, above });
  }, [options.length]);

  function openMenu() {
    if (disabled || !options.length) return;
    updatePosition();
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(idx >= 0 ? idx : options.findIndex((option) => !option.disabled));
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    updatePosition();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", updatePosition, { passive: true, capture: true });
    window.addEventListener("resize", updatePosition);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const menu = menuRef.current;
    const option = menu?.children[activeIndex];
    if (menu && option) {
      const bounds = menu.getBoundingClientRect();
      const item = option.getBoundingClientRect();
      if (item.bottom > bounds.bottom) menu.scrollTop += item.bottom - bounds.bottom;
      else if (item.top < bounds.top) menu.scrollTop -= bounds.top - item.top;
    }
  }, [open, activeIndex]);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((prev) => {
        let next = prev < 0 && step === -1 ? 0 : prev;
        for (let i = 0; i < options.length; i++) {
          next = (next + step + options.length) % options.length;
          if (!options[next]?.disabled) return next;
        }
        return prev;
      });
    } else if (event.key === "Enter" || event.key === " ") {
      if (open && activeIndex >= 0 && options[activeIndex] && !options[activeIndex].disabled) {
        event.preventDefault();
        onChange(options[activeIndex].value);
        setOpen(false);
      }
    }
  }

  const portalTarget =
    (typeof document !== "undefined"
      ? triggerRef.current?.closest("dialog") ?? document.body
      : null);

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-required={required || undefined}
        aria-activedescendant={open && options[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        disabled={disabled}
        className={`x-select-trigger ${variant === "pill" ? "x-select-pill" : ""} ${open ? "x-select-open" : ""}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="x-select-value">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`x-select-chevron ${open ? "x-select-chevron-up" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open &&
        portalTarget &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className={`x-select-menu ${coords.above ? "x-select-menu-above" : ""}`}
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
            }}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  id={`${listboxId}-${idx}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  className={`x-select-option ${isSelected ? "x-select-option-selected" : ""} ${isActive ? "x-select-option-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <Check size={16} className="x-select-check" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>,
          portalTarget,
        )}
    </>
  );
}
