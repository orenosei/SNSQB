import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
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
  variant?: "default" | "pill" | "compact";
}) {
  const compact = variant === "compact";
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [keyboardNavigation, setKeyboardNavigation] = useState(false);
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
    if (compact) {
      const menu = menuRef.current;
      if (!menu) return;
      const style = getComputedStyle(menu);
      // Read the spacing tokens in CSS pixels so positioning matches the theme.
      const gutter = parseFloat(style.scrollMarginInlineStart);
      const gap = parseFloat(style.scrollMarginBlockStart);
      const maxWidth = Math.max(0, viewportWidth - gutter * 2);
      menu.style.minWidth = `${Math.min(rect.width, maxWidth)}px`;
      menu.style.maxWidth = `${maxWidth}px`;

      const naturalHeight = menu.scrollHeight + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      const preferredHeight = Math.min(naturalHeight, viewportHeight / 2);
      const spaceBelow = viewportHeight - rect.bottom - gap - gutter;
      const spaceAbove = rect.top - gap - gutter;
      const above = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
      menu.style.maxHeight = `${Math.max(0, Math.min(preferredHeight, above ? spaceAbove : spaceBelow))}px`;
      const bounds = menu.getBoundingClientRect();
      menu.style.left = `${Math.max(gutter, Math.min(rect.left, viewportWidth - bounds.width - gutter))}px`;
      menu.style.top = `${above ? rect.top - gap - bounds.height : rect.bottom + gap}px`;
      return;
    }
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
  }, [compact, options.length]);

  function openMenu(viaKeyboard = false) {
    if (disabled || !options.length) return;
    if (!compact) updatePosition();
    setKeyboardNavigation(viaKeyboard);
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(idx >= 0 ? idx : options.findIndex((option) => !option.disabled));
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open || !compact || !menuRef.current || !triggerRef.current) return;
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(triggerRef.current);
    observer.observe(menuRef.current);
    return () => observer.disconnect();
  }, [open, compact, updatePosition]);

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
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    updatePosition();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    const onScroll = (event: Event) => {
      if (!compact || event.target !== menuRef.current) updatePosition();
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", updatePosition);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, compact, updatePosition]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const menu = menuRef.current;
    const option = menu?.children[activeIndex];
    if (menu && option) {
      const bounds = menu.getBoundingClientRect();
      const item = option.getBoundingClientRect();
      const padding = compact ? getComputedStyle(menu) : undefined;
      const top = padding ? bounds.top + menu.clientTop + parseFloat(padding.paddingTop) : bounds.top;
      const bottom = padding ? bounds.top + menu.clientTop + menu.clientHeight - parseFloat(padding.paddingBottom) : bounds.bottom;
      if (item.bottom > bottom) menu.scrollTop += item.bottom - bottom;
      else if (item.top < top) menu.scrollTop -= top - item.top;
    }
  }, [open, activeIndex, compact]);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu(true);
        return;
      }
      setKeyboardNavigation(true);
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
      ? triggerRef.current?.closest("dialog, .teaching-dialog-content") ?? document.body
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
        data-keyboard={open && keyboardNavigation || undefined}
        disabled={disabled}
        className={`x-select-trigger ${variant === "default" ? "" : `x-select-${variant}`} ${open ? "x-select-open" : ""}`}
        onClick={event => (open ? setOpen(false) : openMenu(event.detail === 0))}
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
            className={`x-select-menu ${compact ? "x-select-menu-compact" : coords.above ? "x-select-menu-above" : ""}`}
            data-keyboard={keyboardNavigation || undefined}
            style={compact ? undefined : {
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
                  onPointerMove={() => {
                    if (opt.disabled) return;
                    setKeyboardNavigation(false);
                    setActiveIndex(idx);
                  }}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <span className={opt.description ? "x-select-option-copy" : undefined}>
                    {opt.label}
                    {opt.description && <span className="x-select-option-description">{opt.description}</span>}
                  </span>
                  {(isSelected || compact) && (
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
