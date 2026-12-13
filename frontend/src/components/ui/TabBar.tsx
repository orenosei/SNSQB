import { Link, NavLink } from "react-router";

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
        const isActive = activeId === tab.id;
        const className = `x-tab ${isActive ? "x-tab-active" : ""}`;
        const content = (
          <span className="x-tab-inner">
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== 0 && (
              <span className="x-tab-badge">{tab.badge}</span>
            )}
            <span className="x-tab-indicator" aria-hidden="true" />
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
            className={className}
            onClick={() => onChange?.(tab.id)}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}
