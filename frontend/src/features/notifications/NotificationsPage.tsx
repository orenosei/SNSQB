import {
  useMutation,
  useQuery,
  type InfiniteData,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { TabBar } from "../../components/ui/TabBar";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { errorMessage, isAccessDenied } from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import { notificationDestination } from "../../lib/notificationTarget";
import {
  getNotification,
  getNotifications,
  useNotificationList,
  type NotificationList,
  markAllNotificationsRead,
  markNotificationRead,
} from "./api";

import { NotificationListContent, notificationTitle, notificationKind } from "./NotificationList";
import "../../styles/notifications.css";

const filters = [
  ["all", "Tất cả"], ["unread", "Chưa đọc"], ["social", "Tương tác"], ["academic", "Học tập"],
] as const;

export function NotificationsPage() {
  const client = useQueryClient();
  const canReview = useProfile().data?.role === "LECTURER";
  const query = useNotificationList();
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const sentinel = useRef<HTMLDivElement>(null);
  const lastAutoPage = useRef<{ filter: typeof filter; count: number } | null>(null);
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
  const items = (denied ? [] : query.data?.pages.flatMap(page => page.items ?? []) ?? []).filter(item => {
    if (!validId(item.notification_id)) return true;
    if (seen.has(item.notification_id)) return false;
    seen.add(item.notification_id);
    return true;
  });
  const unread = denied ? undefined : query.data?.pages[0]?.unread_count;
  const visible = items.filter(item => {
    if (filter === "all") return true;
    if (filter === "unread") return !item.read_at;
    return notificationKind(item).group === filter;
  });
  const canLoad = !!query.hasNextPage && !denied && !(filter === "unread" && unread === 0);
  const { fetchNextPage } = query;

  useEffect(() => {
    if (!sentinel.current || !canLoad || query.isFetching || query.isError || visible.length < 6) return;
    if (lastAutoPage.current?.filter === filter && lastAutoPage.current.count === visible.length) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        lastAutoPage.current = { filter, count: visible.length };
        void fetchNextPage();
      }
    }, { rootMargin: "120px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [canLoad, fetchNextPage, filter, query.isFetching, query.isError, visible.length]);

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
              disabled={!(unread ?? items.some(item => !item.read_at)) || markAll.isPending || markOne.isPending}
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
              <Settings size={19} aria-hidden="true" />
            </Link>
          </div>
        }
      >
        <TabBar variant="pill" ariaLabel="Lọc thông báo" activeId={filter}
          tabs={filters.map(([id, label]) => ({ id, label, badge: id === "unread" ? unread : undefined }))}
          onChange={id => {
            const next = filters.find(([value]) => value === id);
            if (next) setFilter(next[0]);
          }} />
      </StickyHeader>
      <div className="x-notifications-body">
        {(markOne.isError || markAll.isError) && (
          <ErrorNotice message={errorMessage(markOne.error || markAll.error)} />
        )}
        {query.isPending ? (
          <div className="notification-skeleton" role="status" aria-label="Đang tải thông báo">
            {[0, 1, 2, 3].map(index => <div key={index}><span /><span /><span /></div>)}
          </div>
        ) : visible.length ? (
          <NotificationListContent
            items={visible}
            canReview={canReview}
            busy={markOne.isPending || markAll.isPending}
            onRead={id => markOne.mutate(id)}
          />
        ) : !query.isError && (
          canLoad ? <p className="notification-page-note">Xem thêm để tìm thông báo phù hợp.</p> :
            <div className="notification-empty"><Bell size={24} aria-hidden="true" /><h2>{filter === "unread"
              ? "Bạn đã đọc tất cả thông báo."
              : filter === "all" ? "Không có thông báo." : "Không có thông báo thuộc nhóm này."}</h2></div>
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
        <div ref={sentinel} className="notification-pagination">
          <LoadMore hasNext={canLoad && !query.isError} pending={query.isFetchingNextPage}
            load={() => { if (!query.isFetching) void fetchNextPage(); }} />
        </div>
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
