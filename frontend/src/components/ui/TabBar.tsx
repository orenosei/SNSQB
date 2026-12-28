import type { KeyboardEvent, ReactNode } from "react";
import { Link, NavLink } from "react-router";

export interface TabItem {
  id: string;
  label: string;
  to?: string;
  end?: boolean;
  badge?: number | string;
  panelId?: string;
  icon?: ReactNode;
}

export function TabBar({
  tabs,
  activeId,
  onChange,
  ariaLabel = "Chuyển mục",
  variant = "primary",
}: {
  tabs: TabItem[];
  activeId?: string;
  onChange?: (id: string) => void;
  ariaLabel?: string;
  variant?: "primary" | "segmented" | "pill";
}) {
  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!(event.target instanceof HTMLButtonElement)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"], button[aria-pressed]'));
    const current = buttons.indexOf(event.target);
    if (current < 0) return;
    let next: number;
    switch (event.key) {
      case "Home":
        next = 0;
        break;
      case "End":
        next = buttons.length - 1;
        break;
      case "ArrowLeft":
        next = (current - 1 + buttons.length) % buttons.length;
        break;
      case "ArrowRight":
        next = (current + 1) % buttons.length;
        break;
      default:
        return;
    }
    event.preventDefault();
    buttons[next]?.focus();
    buttons[next]?.click();
  }

  const hasLinks = tabs.some(tab => tab.to);
  const hasPanels = tabs.some(tab => tab.panelId);
  const className = `x-tabs${variant === "primary" ? "" : ` x-tabs-${variant}`}`;
  function renderItem(tab: TabItem) {
    const isActive = activeId === tab.id;
    const className = `x-tab ${isActive ? "x-tab-active" : ""}`;
    const content = (
      <span className="x-tab-inner">
        {tab.icon}
        <span>{tab.label}</span>
        {tab.badge !== undefined && tab.badge !== 0 && (
          <span className="x-tab-badge">{tab.badge}</span>
        )}
        {variant === "primary" && <span className="x-tab-indicator" aria-hidden="true" />}
      </span>
    );

    if (tab.to) {
      if (activeId !== undefined) {
        return (
          <Link
            key={tab.id}
            to={tab.to}
            aria-current={isActive ? "page" : undefined}
            className={className}
          >
            {content}
          </Link>
        );
      }

      return (
        <NavLink
          key={tab.id}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `x-tab ${isActive ? "x-tab-active" : ""}`
          }
        >
          {content}
        </NavLink>
      );
    }

    return (
      <button
        key={tab.id}
        type="button"
        id={tab.panelId ? `${tab.panelId}-label` : undefined}
        role={tab.panelId ? "tab" : undefined}
        aria-selected={tab.panelId ? isActive : undefined}
        aria-pressed={tab.panelId ? undefined : isActive}
        aria-controls={tab.panelId}
        tabIndex={!tab.panelId || isActive || activeId === undefined ? 0 : -1}
        className={className}
        onClick={() => onChange?.(tab.id)}
      >
        {content}
      </button>
    );
  }

  if (tabs.every(tab => tab.to)) {
    return <nav className={className} aria-label={ariaLabel}>{tabs.map(renderItem)}</nav>;
  }
  if (hasLinks) {
    return (
      <div className={className}>
        <div className="contents" role={hasPanels ? "tablist" : "group"} aria-label={ariaLabel} onKeyDown={handleTabKey}>
          {tabs.filter(tab => !tab.to).map(renderItem)}
        </div>
        {tabs.filter(tab => tab.to).map(renderItem)}
      </div>
    );
  }
  return <div className={className} aria-label={ariaLabel} role={hasPanels ? "tablist" : "group"}
    onKeyDown={handleTabKey}>{tabs.map(renderItem)}</div>;
}
