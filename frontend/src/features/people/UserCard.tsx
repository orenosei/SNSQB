import type { ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import { UserHoverCard } from "../../components/ui/UserHoverCard";
import { validId } from "../../lib/cursor";
import type { AuthorDto } from "../social/types";

export function UserCard({
  person,
  subtitle,
  description,
  children,
  backTo,
}: {
  person: AuthorDto;
  subtitle?: string;
  description?: string;
  children?: ReactNode;
  backTo?: string;
}) {
  const href = validId(person.user_id) ? `/users/${person.user_id}` : "/me";
  return (
    <article className="x-user-row">
      <div className="x-user-row-main">
        <UserHoverCard
          userId={person.user_id}
          name={person.full_name}
          avatarUrl={person.avatar_url}
        >
          <Link to={href} state={backTo ? { backTo } : undefined} aria-label={person.full_name || "Thành viên"}>
            <Avatar name={person.full_name} url={person.avatar_url} frame={person.frame_url} />
          </Link>
        </UserHoverCard>
        <div className="x-user-row-info">
          <UserHoverCard
            userId={person.user_id}
            name={person.full_name}
            avatarUrl={person.avatar_url}
          >
            <Link to={href} state={backTo ? { backTo } : undefined}>
              <strong>{person.full_name || "Thành viên"}</strong>
            </Link>
          </UserHoverCard>
          {subtitle && <p>{subtitle}</p>}
          {description && <p className="x-user-row-description">{description}</p>}
        </div>
      </div>
      {children && <div className="x-user-row-actions">{children}</div>}
    </article>
  );
}
