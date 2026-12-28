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
  variant?: "primary" | "segmented";
}) {
  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!(event.target instanceof HTMLButtonElement) || event.target.getAttribute("role") !== "tab") return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]'));
    const current = buttons.indexOf(event.target);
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

  return (
    <div className={`x-tabs${variant === "segmented" ? " x-tabs-segmented" : ""}`} aria-label={ariaLabel} role="tablist" onKeyDown={handleTabKey}>
      {tabs.map((tab) => {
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
            role="tab"
            aria-selected={isActive}
            aria-controls={tab.panelId}
            tabIndex={isActive || activeId === undefined ? 0 : -1}
            className={className}
            onClick={() => onChange?.(tab.id)}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
