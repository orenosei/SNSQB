import { ChevronRight, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import type { ReactNode } from "react";

export type SocialRailLink = {
  label: string;
  to: string;
  icon: LucideIcon;
  detail?: string;
};

export function SocialRailLinkPanel({ title, links, scrollable, fallback }: {
  title: string;
  links: SocialRailLink[];
  scrollable?: boolean;
  fallback?: ReactNode;
}) {
  return (
    <section className="home-rail-panel" aria-label={title}>
      <h2>{title}</h2>
      {links.length ? (
        <ul className={scrollable ? "home-rail-list home-subject-list" : "home-rail-list"}>
          {links.map(({ label, to, icon: Icon, detail }) => (
            <li key={to}>
              <Link to={to} className="home-subject-link">
                <span className="home-subject-icon"><Icon size={17} aria-hidden="true" /></span>
                <span className="home-rail-copy">
                  <strong>{label}</strong>
                  {detail && <small>{detail}</small>}
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : fallback}
    </section>
  );
}
