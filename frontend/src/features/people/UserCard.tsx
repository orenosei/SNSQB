import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import { validId } from "../../lib/cursor";
import type { AuthorDto } from "../social/types";

export function UserCard({
  person,
  subtitle,
  children,
}: {
  person: AuthorDto;
  subtitle?: string;
  children?: ReactNode;
}) {
  const href = validId(person.user_id) ? `/users/${person.user_id}` : "/me";
  return (
    <article className="x-user-row">
      <div className="x-user-row-main">
        <Link to={href} aria-label={person.full_name || "Thành viên"}>
          <Avatar name={person.full_name} url={person.avatar_url} />
        </Link>
        <div className="x-user-row-info">
          <Link to={href}>
            <strong>{person.full_name || "Thành viên"}</strong>
          </Link>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {children && <div className="x-user-row-actions">{children}</div>}
    </article>
  );
}
