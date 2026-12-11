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
          query.isPending
            ? "Đang cập nhật thông báo…"
            : query.isError && !query.data
              ? "Chưa thể cập nhật thông báo"
              : unread
                ? `${unread} thông báo chưa đọc`
                : "Bạn đã xem hết thông báo"
        }
        rightAction={
          <div className="inline-actions">
            <button
              type="button"
              className="button button-secondary"
              disabled={!unread || markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              <CheckCheck size={16} />
              <span>Đánh dấu tất cả đã đọc</span>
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
        <EmptyState
          title="Chưa có thông báo"
          description="Hoạt động mới từ bạn bè, bài viết và bộ câu hỏi sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="x-post-list">
          {items.map((item, index) => (
            <article
              key={item.notification_id || index}
              className={`x-notif-row ${!item.read_at ? "x-notif-unread" : ""}`}
            >
              <span className="x-notif-icon" aria-hidden="true">
                <Bell size={18} />
              </span>
              <div className="x-notif-body">
                <strong>{item.title || "Thông báo"}</strong>
                <p>{item.body}</p>
                <small className="x-post-meta">
                  {formatTime(item.created_at)}
                </small>
                {notificationDestination(item.target) ? (
                  <Link
                    to={notificationDestination(item.target)!}
                    className="x-activity-link"
                    onClick={() => {
                      if (
                        !item.read_at &&
                        validId(item.notification_id) &&
                        !markOne.isPending
                      )
                        markOne.mutate(item.notification_id);
                    }}
                  >
                    Xem chi tiết
                  </Link>
                ) : item.target ? (
                  <small className="x-post-meta">
                    Chi tiết này chưa khả dụng trong ứng dụng.
                  </small>
                ) : null}
              </div>
              {!item.read_at && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={markOne.isPending || !validId(item.notification_id)}
                  onClick={() => markOne.mutate(item.notification_id!)}
                >
                  Đã đọc
                </button>
              )}
            </article>
          ))}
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
