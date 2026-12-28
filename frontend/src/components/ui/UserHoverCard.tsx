import {
  useEffect,
  useLayoutEffect,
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
import { activeOverlay, closestOverlay, observeAnchor, overlayPortalHost, overlayViewport } from "../../lib/overlay";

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
  const cardRef = useRef<HTMLDivElement>(null);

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

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const card = cardRef.current;
    if (!open || !trigger || !card) return;
    const update = () => {
      const rect = trigger.getBoundingClientRect();
      const viewport = overlayViewport();
      const gap = 8;
      const gutter = 12;
      const below = viewport.bottom - rect.bottom - gap - gutter;
      const above = rect.top - viewport.top - gap - gutter;
      card.style.maxWidth = `${Math.max(0, viewport.width - 2 * gutter)}px`;
      const naturalHeight = card.scrollHeight + card.offsetHeight - card.clientHeight;
      const placeAbove = below < naturalHeight && above > below;
      card.style.maxHeight = `${Math.max(0, placeAbove ? above : below)}px`;
      card.style.left = `${Math.max(viewport.left + gutter, Math.min(rect.left, viewport.right - card.offsetWidth - gutter))}px`;
      card.style.top = `${placeAbove ? rect.top - gap - card.offsetHeight : rect.bottom + gap}px`;
    };
    const stopObserving = observeAnchor(trigger, card, update, () => setOpen(false));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || activeOverlay() !== closestOverlay(trigger)) return;
      if (card.contains(document.activeElement)) {
        event.preventDefault();
        event.stopPropagation();
        trigger.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
      }
      setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      stopObserving();
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  function scheduleOpen() {
    if (!canHover) return;
    if (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches) {
      return;
    }
    clearTimers();
    openTimer.current = setTimeout(() => {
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
            ref={cardRef}
            className="x-hover-card"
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
          overlayPortalHost(triggerRef.current),
        )}
    </>
  );
}
