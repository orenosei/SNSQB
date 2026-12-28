import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

export function PageHeader({
  title,
  subtitle,
  backTo,
  onBack,
  rightAction,
  tabsOnly = false,
  children,
}: {
  title: string;
  subtitle?: string;
  backTo?: string;
  onBack?: () => void;
  rightAction?: ReactNode;
  tabsOnly?: boolean;
  children?: ReactNode;
}) {
  const showBack = Boolean(backTo || onBack);
  if (tabsOnly && !showBack && !rightAction) {
    return (
      <header className="x-sticky-header">
        <h1 className="sr-only">{title}</h1>
        {children}
      </header>
    );
  }

  const heading = (
    <div className="x-sticky-header-row">
      <div className="x-sticky-header-start">
        {showBack &&
          (backTo ? (
            <Link
              to={backTo}
              className="x-icon-btn"
              aria-label="Quay lại"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              className="x-icon-btn"
              aria-label="Quay lại"
              onClick={onBack}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          ))}
        <div className="x-sticky-header-titles">
          <h1>{title}</h1>
          {subtitle && <p className="x-sticky-header-sub">{subtitle}</p>}
        </div>
      </div>
      {rightAction && <div className="x-sticky-header-end">{rightAction}</div>}
    </div>
  );

  return <header className="x-sticky-header">{heading}{children}</header>;
}
