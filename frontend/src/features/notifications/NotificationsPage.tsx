import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { Link } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { errorMessage } from "../../lib/api";
import { formatTime, nextCursor, validId } from "../../lib/cursor";
import { notificationDestination } from "../../lib/notificationTarget";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./api";

export function NotificationsPage() {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ["notifications"],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => getNotifications(pageParam),
    getNextPageParam: (last, _pages, cursor) => nextCursor(last, cursor),
    refetchInterval: 30000,
  });
  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () =>
      void client.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () =>
      void client.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const items = query.data?.pages.flatMap((page) => page.items || []) || [];
  const unread = query.data?.pages[0]?.unread_count || 0;

  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Thông báo"
        subtitle={
          unread
            ? `${unread} thông báo chưa đọc`
            : items.length
              ? "Bạn đã xem hết thông báo"
              : undefined
        }
        rightAction={
          <div className="inline-actions">
            <button
              type="button"
              className="x-icon-btn"
              aria-label="Đánh dấu tất cả đã đọc"
              title="Đánh dấu tất cả đã đọc"
              disabled={!unread || markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              <CheckCheck size={18} aria-hidden="true" />
            </button>
            <Link
              to="/settings/notifications"
              className="x-icon-btn"
              aria-label="Cài đặt thông báo"
              title="Cài đặt thông báo"
            >
              <Settings size={19} />
            </Link>
          </div>
        }
      />

      {(markOne.isError || markAll.isError) && (
        <div style={{ padding: "8px 16px" }}>
          <ErrorNotice message={errorMessage(markOne.error || markAll.error)} />
        </div>
      )}

      {query.isPending ? (
        <Loading label="Đang tải thông báo…" />
      ) : !items.length && !query.isError ? (
        <EmptyState title="Chưa có thông báo" />
      ) : (
        <div className="x-post-list">
          {items.map((item, index) => {
            const target = notificationDestination(item.target);
            const title = item.title || "Thông báo";
            const content = (
              <>
                <span className="x-notif-icon" aria-hidden="true">
                  <Bell size={18} />
                </span>
                <div className="x-notif-body">
                  <strong>
                    {!item.read_at && <span className="x-notif-unread-dot" aria-hidden="true" />}
                    {title}
                  </strong>
                  {item.body && <p>{item.body}</p>}
                  <small className="x-post-meta">{formatTime(item.created_at)}</small>
                  {!target && item.target && (
                    <small className="x-post-meta">Chi tiết này chưa khả dụng trong ứng dụng.</small>
                  )}
                </div>
              </>
            );
            return (
              <article
                key={item.notification_id || index}
                className={`x-notif-row ${!item.read_at ? "x-notif-unread" : ""}`}
              >
                {target ? (
                  <Link
                    to={target}
                    state={{ backTo: "/notifications" }}
                    className="x-notif-main"
                    aria-label={title}
                    onClick={() => {
                      if (
                        !item.read_at &&
                        validId(item.notification_id) &&
                        !markOne.isPending
                      )
                        markOne.mutate(item.notification_id);
                    }}
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="x-notif-main">{content}</div>
                )}
                {!item.read_at && (
                  <button
                    type="button"
                    className="x-icon-btn x-notif-mark"
                    aria-label="Đã đọc"
                    title="Đánh dấu đã đọc"
                    disabled={markOne.isPending || !validId(item.notification_id)}
                    onClick={() => markOne.mutate(item.notification_id!)}
                  >
                    <CheckCheck size={17} aria-hidden="true" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {query.isError && (
        <QueryError
          error={query.error}
          pending={query.isFetching}
          retry={() =>
            void (query.isFetchNextPageError
              ? query.fetchNextPage()
              : query.refetch())
          }
        />
      )}
      <LoadMore
        hasNext={!!query.hasNextPage}
        pending={query.isFetchingNextPage}
        load={() => void query.fetchNextPage()}
      />
    </div>
  );
}
