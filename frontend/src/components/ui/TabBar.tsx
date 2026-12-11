import { NavLink } from "react-router";

export interface TabItem {
  id: string;
  label: string;
  to?: string;
  end?: boolean;
  badge?: number | string;
}

export function TabBar({
  tabs,
  activeId,
  onChange,
  ariaLabel = "Chuyển mục",
}: {
  tabs: TabItem[];
  activeId?: string;
  onChange?: (id: string) => void;
  ariaLabel?: string;
}) {
  return (
    <nav className="x-tabs" aria-label={ariaLabel} role="tablist">
      {tabs.map((tab) => {
        if (tab.to) {
          return (
            <NavLink
              key={tab.id}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `x-tab ${isActive ? "x-tab-active" : ""}`
              }
            >
              <span className="x-tab-inner">
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== 0 && (
                  <span className="x-tab-badge">{tab.badge}</span>
                )}
                <span className="x-tab-indicator" aria-hidden="true" />
              </span>
            </NavLink>
          );
        }

        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`x-tab ${isActive ? "x-tab-active" : ""}`}
            onClick={() => onChange?.(tab.id)}
          >
            <span className="x-tab-inner">
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== 0 && (
                <span className="x-tab-badge">{tab.badge}</span>
              )}
              <span className="x-tab-indicator" aria-hidden="true" />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
