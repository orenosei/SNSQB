import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  type InfiniteData,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";
import { ArrowUpRight, Award, Bell, CheckCheck, Flag, Info, MessageCircle, Settings, UserPlus } from "lucide-react";
import { Link, useParams } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { errorMessage, isAccessDenied } from "../../lib/api";
import { formatTime, nextCursor, routeId, validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import { notificationDestination } from "../../lib/notificationTarget";
import {
  getNotification,
  getNotifications,
  type Notification,
  type NotificationList,
  markAllNotificationsRead,
  markNotificationRead,
} from "./api";

const titles: Record<NonNullable<Notification["type"]>, string> = {
  FRIEND_REQUEST: "Lời mời kết bạn",
  NEW_COMMENT: "Bình luận mới",
  COMMENT_REPLY: "Có phản hồi bình luận",
  FRIEND_ACCEPTED: "Lời mời kết bạn đã được chấp nhận",
  QUESTION_APPROVED: "Câu hỏi đã được duyệt",
  EARNED_BADGE: "Huy hiệu mới",
  BADGE_REVOKED: "Huy hiệu đã bị thu hồi",
  QUESTION_ERROR_REPORTED: "Câu hỏi được báo lỗi",
  QUESTION_ERROR_PENALTY: "Điều chỉnh điểm do câu hỏi sai sót",
  GAME5_SEMESTER_RECAP: "Tổng kết báo lỗi học kỳ",
  LEADERBOARD_HONOR: "Vinh danh bảng xếp hạng",
  REPORT_REVIEWED: "Báo cáo đã được xem xét",
  MODERATION_NOTICE: "Thông báo kiểm duyệt",
};

function notificationTitle(item: Notification) {
  return item.title || (item.type && titles[item.type]) || "Thông báo";
}

export function NotificationsPage() {
  const client = useQueryClient();
  const canReview = useProfile().data?.role === "LECTURER";
  const query = useInfiniteQuery({
    queryKey: ["notifications"],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => getNotifications(pageParam),
    getNextPageParam: (last, _pages, cursor, cursors) => {
      const next = nextCursor(last, cursor);
      return cursors.includes(next) ? undefined : next;
    },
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

  const seen = new Set<number>();
  const denied = isAccessDenied(query.error);
  const items = (denied ? [] : query.data?.pages.flatMap((page) => page.items || []) || []).filter(item => {
    if (!validId(item.notification_id)) return true;
    if (seen.has(item.notification_id)) return false;
    seen.add(item.notification_id);
    return true;
  });
  const unread = !denied ? query.data?.pages[0]?.unread_count || 0 : 0;

  return (
    <div className="x-feed-page x-notifications-page">
      <StickyHeader
        title="Thông báo"
        rightAction={
          <div className="inline-actions">
            <button
              type="button"
              className="x-icon-btn"
              aria-label="Đánh dấu tất cả đã đọc"
              title="Đánh dấu tất cả đã đọc"
              disabled={!unread || markAll.isPending || markOne.isPending}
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

      <div className="x-notifications-body">
        {query.isSuccess && items.length > 0 && <p className="x-notifications-summary" role="status">
          {unread ? `${unread} thông báo chưa đọc` : "Bạn đã xem hết thông báo"}
        </p>}

        {(markOne.isError || markAll.isError) && (
          <div className="x-notifications-error">
            <ErrorNotice message={errorMessage(markOne.error || markAll.error)} />
          </div>
        )}

        {query.isPending ? (
          <Loading label="Đang tải thông báo…" />
        ) : !items.length && !query.isError ? (
          <EmptyState title="Chưa có thông báo" />
        ) : (
          <div className="x-notifications-list">
            {items.map((item, index) => {
              const destination = notificationDestination(item, canReview);
              const detailPath = validId(item.notification_id) ? `/notifications/${item.notification_id}` : undefined;
              const target = destination ?? detailPath;
              const title = notificationTitle(item);
              const opensPost = !!destination && destination.startsWith("/posts/");
              const Icon = item.type === "NEW_COMMENT" || item.type === "COMMENT_REPLY" ? MessageCircle
                : item.type === "FRIEND_REQUEST" || item.type === "FRIEND_ACCEPTED" ? UserPlus
                : item.type === "EARNED_BADGE" || item.type === "LEADERBOARD_HONOR" ? Award
                : item.type === "QUESTION_ERROR_REPORTED" || item.type === "MODERATION_NOTICE" ? Flag : Bell;
              const content = (
                <>
                  <span className="x-notif-icon" aria-hidden="true">
                    <Icon size={19} />
                  </span>
                  <div className="x-notif-body">
                    <strong>
                      {!item.read_at && <span className="x-notif-unread-dot" aria-hidden="true" />}
                      {title}
                    </strong>
                    {item.body && <p>{item.body}</p>}
                    {item.created_at && <time className="x-post-meta" dateTime={item.created_at}>{formatTime(item.created_at)}</time>}
                    {item.metadata?.withdrawn && <small className="x-post-meta">Thông báo đã được thu hồi.</small>}
                    {!target && item.target && (
                      <small className="x-post-meta">Chi tiết này chưa khả dụng trong ứng dụng.</small>
                    )}
                  </div>
                  {opensPost && <ArrowUpRight className="x-notif-open" size={17} aria-hidden="true" />}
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
                          !markOne.isPending && !markAll.isPending
                        )
                          markOne.mutate(item.notification_id);
                      }}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="x-notif-main">{content}</div>
                  )}
                  {destination && detailPath && !opensPost && (
                    <Link to={detailPath} aria-label={`Chi tiết thông báo ${title}`} className="x-icon-btn x-notif-mark">
                      <Info size={17} aria-hidden="true" />
                    </Link>
                  )}
                  {!item.read_at && (
                    <button
                      type="button"
                      className="x-icon-btn x-notif-mark"
                      aria-label="Đã đọc"
                      title="Đánh dấu đã đọc"
                      disabled={markOne.isPending || markAll.isPending || !validId(item.notification_id)}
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
          hasNext={!!query.hasNextPage && !denied}
          pending={query.isFetchingNextPage}
          load={() => void query.fetchNextPage()}
        />
      </div>
    </div>
  );
}

export function NotificationDetailPage() {
  const { notificationId } = useParams();
  const id = routeId(notificationId);
  const client = useQueryClient();
  const canReview = useProfile().data?.role === "LECTURER";
  const query = useQuery({
    queryKey: ["notifications", "detail", id],
    enabled: validId(id),
    queryFn: ({ signal }) => getNotification(id!, signal),
  });
  const mark = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => client.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const status = axios.isAxiosError(query.error) ? query.error.response?.status : undefined;
  const missing = status === 404;
  const cachedList = client.getQueryState<InfiniteData<NotificationList>>(["notifications"]);
  const cachedPages = isAccessDenied(cachedList?.error) ? undefined : cachedList?.data;
  const listed = cachedPages?.pages.flatMap(page => page.items ?? [])
    .find(item => item.notification_id === id);
  const fallback = useQuery({
    queryKey: ["notifications", "badge"],
    queryFn: () => getNotifications(),
    enabled: missing && !listed,
  });
  const summary = missing
    ? listed ?? (isAccessDenied(fallback.error) ? undefined : fallback.data?.items?.find(entry => entry.notification_id === id))
    : undefined;
  const item = query.isError ? summary : query.data?.notification_id === id ? query.data : undefined;
  const destination = item && notificationDestination(item, canReview);
  const loading = query.isPending || (missing && !listed && fallback.isFetching && !summary);
  const detailError = status === 403
    ? "Bạn không có quyền xem thông báo này."
    : status === 410
      ? "Thông báo này đã bị gỡ."
      : missing && !summary && !fallback.isError
        ? "Không tìm thấy thông báo hoặc chi tiết không được hỗ trợ."
        : undefined;
  return (
    <div className="x-feed-page">
      <StickyHeader title="Chi tiết thông báo" backTo="/notifications" />
      {!id ? <ErrorNotice message="Mã thông báo không hợp lệ." /> :
        loading ? <Loading label="Đang tải chi tiết thông báo…" /> : (
          <section className="surface rewards-panel">
            {detailError ? <ErrorNotice message={detailError} /> :
              summary ? <p role="status">Chi tiết chưa khả dụng. Bạn đang xem bản tóm tắt từ danh sách thông báo.</p> :
              query.error && <QueryError error={query.error} retry={() => void query.refetch()} />}
            {!item ? !query.error && <EmptyState title="Thông báo không còn khả dụng" /> : (
              <>
                <h2>{notificationTitle(item)}</h2>
                {item.body && <p>{item.body}</p>}
                <p className="x-post-meta">{formatTime(item.created_at)}</p>
                {item.metadata?.confirmed_questions?.length ? (
                  <ul>{item.metadata.confirmed_questions.map((question, index) => (
                    <li key={question.question_id ?? index}>
                      {[question.subject_name, question.question_snippet,
                        question.points == null ? undefined : `${question.points} điểm`].filter(Boolean).join(" · ")}
                    </li>
                  ))}</ul>
                ) : null}
                <div className="invite-actions">
                  {destination ? <Link state={{ backTo: `/notifications/${id}` }} to={destination}
                    className="button button-secondary">Mở nội dung liên quan</Link> :
                    <p>{item.metadata?.withdrawn ? "Thông báo đã được thu hồi." : "Nội dung liên quan chưa khả dụng."}</p>}
                  {!item.read_at && !mark.isSuccess && (
                    <button className="button button-secondary" disabled={mark.isPending} onClick={() => mark.mutate(id)}>
                      Đánh dấu đã đọc
                    </button>
                  )}
                </div>
                {mark.error && <ErrorNotice message={errorMessage(mark.error)} />}
              </>
            )}
          </section>
        )}
    </div>
  );
}
