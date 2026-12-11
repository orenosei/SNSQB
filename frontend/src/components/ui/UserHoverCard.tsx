import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { Avatar, imageUrl } from "../Avatar";
import {
  follow,
  refreshPeople,
  unfollow,
  usePublicProfile,
  useRelationship,
} from "../../features/people/api";
import { useProfile } from "../../features/profile/api";
import { validId } from "../../lib/cursor";

export function UserHoverCard({
  userId,
  name,
  avatarUrl,
  children,
}: {
  userId?: number;
  name?: string;
  avatarUrl?: string;
  children: ReactNode;
}) {
  const me = useProfile();
  const client = useQueryClient();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; above: boolean }>({
    top: 0,
    left: 0,
    above: false,
  });

  const canHover = validId(userId);
  const isSelf = validId(userId) && userId === me.data?.user_id;

  const profile = usePublicProfile(open && canHover ? userId : undefined);
  const relation = useRelationship(open && canHover && !isSelf ? userId : undefined);

  const toggleFollow = useMutation({
    mutationFn: async (currentlyFollowing: boolean) =>
      currentlyFollowing ? unfollow(userId!) : follow(userId!),
    onSuccess: () => void refreshPeople(client, false),
  });

  function clearTimers() {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const startY = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 36) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  function computePosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cardWidth = 300;
    const estimatedHeight = 230;
    const above = rect.bottom + estimatedHeight + 12 > window.innerHeight && rect.top > estimatedHeight;
    const top = above ? rect.top - 8 : rect.bottom + 8;
    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - cardWidth - 12),
    );
    setCoords({ top, left, above });
  }

  function scheduleOpen() {
    if (!canHover) return;
    if (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches) {
      return;
    }
    clearTimers();
    openTimer.current = setTimeout(() => {
      computePosition();
      setOpen(true);
    }, 300);
  }

  function scheduleClose() {
    clearTimers();
    closeTimer.current = setTimeout(() => setOpen(false), 160);
  }

  const data = profile.data;
  const counts = relation.data?.counts;
  const rel = relation.data?.relationship_with_me;
  const following = rel?.following === true;
  const cover = imageUrl(data?.cover_url);
  const href = isSelf ? "/me" : `/users/${userId}`;

  return (
    <>
      <span
        ref={triggerRef}
        className="x-hover-trigger"
        onMouseEnter={scheduleOpen}
        onMouseLeave={scheduleClose}
      >
        {children}
      </span>
      {open &&
        canHover &&
        createPortal(
          <div
            className={`x-hover-card ${coords.above ? "x-hover-card-above" : ""}`}
            style={{ top: coords.top, left: coords.left }}
            role="dialog"
            aria-label={`Thông tin ${data?.full_name || name || "thành viên"}`}
            onMouseEnter={clearTimers}
            onMouseLeave={scheduleClose}
          >
            <div
              className="x-hover-cover"
              style={
                cover
                  ? { backgroundImage: `url(${JSON.stringify(cover)})` }
                  : undefined
              }
            />
            <div className="x-hover-body">
              <div className="x-hover-top">
                <Link to={href} className="x-hover-avatar-ring" onClick={() => setOpen(false)}>
                  <Avatar
                    name={data?.full_name || name}
                    url={data?.avatar_url || avatarUrl}
                    frame={data?.frame_url}
                  />
                </Link>
                {!isSelf && rel && !rel.blocked && (
                  <button
                    type="button"
                    className={`button ${following ? "button-secondary" : "button-contrast"}`}
                    disabled={toggleFollow.isPending}
                    onClick={() => toggleFollow.mutate(following)}
                  >
                    {following ? "Đang theo dõi" : "Theo dõi"}
                  </button>
                )}
              </div>

              <Link to={href} className="x-hover-name" onClick={() => setOpen(false)}>
                <strong>{data?.full_name || name || "Thành viên"}</strong>
              </Link>
              <p className="x-hover-role">
                {data?.role === "LECTURER"
                  ? "Giảng viên"
                  : data?.role === "STUDENT"
                    ? "Sinh viên"
                    : "Thành viên SNSQB"}
                {data?.school_faculty ? ` · ${data.school_faculty}` : ""}
              </p>

              {profile.isPending ? (
                <div className="x-typeahead-skeletons" style={{ padding: "8px 0" }} aria-hidden="true">
                  <span className="x-shimmer-line" />
                  <span className="x-shimmer-line short" />
                </div>
              ) : (
                data?.bio && <p className="x-hover-bio">{data.bio}</p>
              )}

              {!isSelf && counts && (
                <div className="x-hover-counts">
                  <span>
                    <strong>{counts.friends_count ?? 0}</strong> bạn bè
                  </span>
                  <span>
                    <strong>{counts.followers_count ?? 0}</strong> người theo dõi
                  </span>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
