import { useEffect, useRef, useState } from "react";
import { ArrowRight, Award, BadgeCheck, BookOpen, Info, RefreshCw, Trophy } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import {
  EmptyState,
  LoadMore,
  PostSkeletons,
  QueryError,
} from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { isAccessDenied } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { usePractice } from "../academic/api";
import { usePost } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import { PostForm } from "../posts/PostForm";
import { useProfile } from "../profile/api";
import type { ActivityFeedItemDto } from "../social/types";
import { FeedTimestamp } from "./FeedTimestamp";
import { useFeed, useNewFeedCount } from "./api";
import "../../styles/student-home.css";

const activityLabels = {
  LEADERBOARD_HONOR_PUBLISHED: "được vinh danh trên bảng xếp hạng",
  SESSION_RESOLVED_APPROVED: "có phiên đóng góp được duyệt",
  EARNED_BADGE: "vừa đạt huy hiệu",
  REACHED_MILESTONE: "vừa đạt cột mốc mới",
  CREATED_POST: "vừa chia sẻ bài viết",
  PUBLISHED_LECTURE_VIDEO: "vừa chia sẻ video bài giảng",
};

const achievementActions = new Set<ActivityFeedItemDto["action_type"]>([
  "LEADERBOARD_HONOR_PUBLISHED", "EARNED_BADGE", "REACHED_MILESTONE",
]);

function activityText(item: ActivityFeedItemDto, key: string) {
  const value = item.content?.[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function SessionAttachment({ item }: { item: ActivityFeedItemDto }) {
  const id = item.target_id;
  const session = usePractice(id);
  const title = session.data?.title || activityText(item, "title");
  const description = session.data?.content || activityText(item, "description");
  const subject = session.data?.subject_code || activityText(item, "subject_code") || session.data?.subject_name || activityText(item, "subject_name");
  const count = session.data?.total_questions ?? session.data?.questions?.length;
  if (!validId(id)) return null;

  return (
    <div className="home-session-attachment">
      <BookOpen size={19} aria-hidden="true" />
      <div className="home-session-copy">
        <strong>{title || "Bộ câu hỏi"}</strong>
        {(subject || count != null) && <p className="x-post-meta">
          {subject && <span>{subject}</span>}
          {count != null && <span>{count} câu hỏi</span>}
        </p>}
        {description && description !== title && <p className="x-post-text">{description}</p>}
        {isAccessDenied(session.error) ? <p className="x-post-meta">Bộ câu hỏi chưa khả dụng với tài khoản này.</p>
          : <Link className="home-study-action" to={`/practice/${id}`}>Luyện tập ngay <ArrowRight size={16} aria-hidden="true" /></Link>}
      </div>
    </div>
  );
}

function LearningActivity({ item }: { item: ActivityFeedItemDto }) {
  const approved = item.action_type === "SESSION_RESOLVED_APPROVED";
  const achievement = achievementActions.has(item.action_type);
  const system = item.actor?.role === "SYSTEM";
  const author = item.actor?.full_name || (system ? "Hệ thống" : "Một thành viên");
  const EventIcon = approved ? BadgeCheck : achievement ? (item.action_type === "EARNED_BADGE" ? Award : Trophy) : Info;
  const isSession = item.target_type === "SESSION" && validId(item.target_id);
  const subject = activityText(item, "subject_code") || activityText(item, "subject_name");
  const title = activityText(item, "badge_name") || activityText(item, "title");
  const description = activityText(item, "description");
  const to = item.action_type === "LEADERBOARD_HONOR_PUBLISHED" ? "/rewards?tab=leaderboard"
    : validId(item.target_id) && item.target_type === "BADGE" ? `/badges/${item.target_id}`
    : validId(item.target_id) && item.target_type === "USER" ? `/users/${item.target_id}` : undefined;
  const linkLabel = item.action_type === "LEADERBOARD_HONOR_PUBLISHED" ? "Xem bảng xếp hạng"
    : item.target_type === "BADGE" ? "Xem huy hiệu" : "Xem thành viên";

  return (
    <article className="x-activity-row home-activity">
      {approved || achievement || system
        ? <span className="home-event-icon" data-tone={approved ? "approved" : achievement ? "honor" : undefined}><EventIcon size={21} aria-hidden="true" /></span>
        : <Avatar name={author} url={item.actor?.avatar_url} frame={item.actor?.frame_url} />}
      <div className="x-activity-content">
        <header className="home-activity-heading">
          <strong>{author}</strong>
          <span className="x-post-meta"><FeedTimestamp value={item.created_at} /></span>
        </header>
        {approved ? <p className="home-event-status" data-tone="approved">Đã duyệt vào ngân hàng</p>
          : <p className="x-post-text">{item.action_type ? activityLabels[item.action_type] : "Có hoạt động mới"}.</p>}
        {isSession ? <SessionAttachment item={item} /> : <>
          {subject && <span className="x-subject-pill">{subject}</span>}
          {title && <strong className="home-activity-title">{title}</strong>}
          {description && description !== title && <p className="x-post-text">{description}</p>}
          {to && <Link className="home-study-action" to={to}>{linkLabel} <ArrowRight size={16} aria-hidden="true" /></Link>}
          {!to && !description && !title && <span className="x-post-meta">Chi tiết hoạt động này chưa khả dụng.</span>}
        </>}
      </div>
    </article>
  );
}

function FeedItem({ item, homeFeed }: { item: ActivityFeedItemDto; homeFeed: boolean }) {
  const post = usePost(
    item.target_type === "POST" ? item.target_id : undefined,
  );
  if (item.target_type === "POST" && validId(item.target_id)) {
    if (post.isPending) return <PostSkeletons />;
    if (post.isError || !post.data)
      return (
        <div className="x-activity-row">
          <div className="x-activity-content">
            <p className="x-post-meta">
              Bài viết không thể hiển thị. Nội dung có thể đã bị xóa hoặc giới
              hạn quyền xem.
            </p>
            <Link className="x-activity-link" to={`/posts/${item.target_id}`}>
              Xem chi tiết
            </Link>
          </div>
        </div>
      );
    return <PostCard post={post.data} homeFeed={homeFeed} feedTitle={activityText(item, "title")} />;
  }

  if (homeFeed) return <LearningActivity item={item} />;

  const authorName = item.actor?.full_name || (item.actor?.role === "SYSTEM" ? "Hệ thống" : "Một thành viên");

  return (
    <div className="x-activity-row">
      <Avatar name={authorName} url={item.actor?.avatar_url} />
      <div className="x-activity-content">
        <p>
          <strong>{authorName}</strong>{" "}
          {item.action_type ? activityLabels[item.action_type] : "có hoạt động mới"}.
        </p>
        <time className="x-post-meta">{formatTime(item.created_at)}</time>
        {item.action_type === "LEADERBOARD_HONOR_PUBLISHED" ? (
          <Link className="x-activity-link" to="/rewards?tab=leaderboard">Xem bảng xếp hạng →</Link>
        ) : validId(item.target_id) && item.target_type === "BADGE" ? (
          <Link className="x-activity-link" to={`/badges/${item.target_id}`}>Xem huy hiệu →</Link>
        ) : validId(item.target_id) && item.target_type === "SESSION" ? (
          <Link className="x-activity-link" to={`/practice/${item.target_id}`}>
            Khám phá bộ câu hỏi →
          </Link>
        ) : validId(item.target_id) && item.target_type === "USER" ? (
          <Link className="x-activity-link" to={`/users/${item.target_id}`}>
            Xem thành viên →
          </Link>
        ) : (
          <span className="x-post-meta">
            Chi tiết hoạt động này chưa khả dụng.
          </span>
        )}
      </div>
    </div>
  );
}

const feedTabs = [
  { id: "ALL", label: "Tất cả" },
  { id: "POST", label: "Chia sẻ" },
  { id: "SESSION", label: "Bộ câu hỏi" },
  { id: "VIDEO", label: "Video" },
];
const studentFeedTabs = [
  ...feedTabs.slice(0, 3),
  { id: "ACHIEVEMENT", label: "Thành tích" },
  feedTabs[3],
];

export function FeedPage() {
  const profile = useProfile();
  const homeFeed = profile.data?.role === "STUDENT";
  const query = useFeed();
  const [since, setSince] = useState(Date.now);
  const [filter, setFilter] = useState("ALL");
  const newFeed = useNewFeedCount(since, !!query.data && !isAccessDenied(query.error));
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, isError: feedIsError, error: feedError, fetchNextPage } = query;
  const canAutoLoad = !!hasNextPage && !isFetchingNextPage && !feedIsError && !isAccessDenied(feedError);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !canAutoLoad || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void fetchNextPage();
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canAutoLoad, fetchNextPage]);

  async function refresh() {
    const startedAt = Date.now();
    const result = await query.refetch();
    if (!result.isError) setSince(startedAt);
  }

  const [created, setCreated] = useState<number>();
  const seen = new Set<number>();
  const seenActivity = new Set<number>();
  const items = (
    isAccessDenied(query.error) ? [] : query.data?.pages.flatMap((page) => page.items || []) || []
  ).filter((item) => {
    if (homeFeed && validId(item.feed_id)) {
      if (seenActivity.has(item.feed_id)) return false;
      seenActivity.add(item.feed_id);
    }
    if (item.target_type !== "POST" || !validId(item.target_id)) return true;
    if (seen.has(item.target_id)) return false;
    seen.add(item.target_id);
    return true;
  });

  const visibleItems = items.filter(
    (item) =>
      filter === "ALL" ||
      (filter === "POST" && item.action_type === "CREATED_POST") ||
      (filter === "SESSION" &&
        item.action_type === "SESSION_RESOLVED_APPROVED") ||
      (filter === "ACHIEVEMENT" && achievementActions.has(item.action_type)) ||
      (filter === "VIDEO" && item.action_type === "PUBLISHED_LECTURE_VIDEO"),
  );

  return (
    <div className={`x-feed-page${homeFeed ? " home-feed" : ""}`}>
      <StickyHeader
        title="Trang chủ"
        rightAction={
          <button
            type="button"
            className="x-icon-btn"
            aria-label="Làm mới bảng tin"
            disabled={query.isFetching}
            onClick={() => void refresh()}
          >
            <RefreshCw size={18} />
          </button>
        }
      >
        <TabBar
          tabs={homeFeed ? studentFeedTabs : feedTabs}
          activeId={filter}
          onChange={setFilter}
          ariaLabel="Lọc bảng tin"
        />
      </StickyHeader>

      <PostForm onSaved={setCreated} homeFeed={homeFeed} />

      {!!newFeed.data?.new_count && (
        <button
          type="button"
          className="x-new-feed-btn"
          disabled={query.isFetching}
          onClick={() => void refresh()}
        >
          Xem {newFeed.data.new_count} hoạt động mới
        </button>
      )}

      {newFeed.isError && (
        <div className="x-feed-banner-notice">
          Chưa thể kiểm tra hoạt động mới.{" "}
          <button
            type="button"
            className="text-button"
            disabled={newFeed.isFetching}
            onClick={() => void newFeed.refetch()}
          >
            Thử lại
          </button>
        </div>
      )}

      {validId(created) && (
        <div className="x-feed-banner-notice" role="status">
          Đã đăng bài viết.{" "}
          <Link to={`/posts/${created}`}>Xem bài vừa đăng</Link>
        </div>
      )}

      {query.isPending ? (
        <PostSkeletons />
      ) : (
        <>
          {!visibleItems.length && !query.isError && (
            <EmptyState
              title={
                filter === "ALL"
                  ? "Bảng tin chưa có hoạt động"
                  : "Chưa có hoạt động phù hợp trong phần đã tải"
              }
              action={
                filter === "ALL" ? (
                  <Link className="button button-primary" to="/search">
                    Tìm bạn học
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setFilter("ALL")}
                  >
                    Xem tất cả
                  </button>
                )
              }
            />
          )}

          <div className="x-post-list">
            {visibleItems.map((item, index) => (
              <FeedItem key={validId(item.feed_id) ? `feed-${item.feed_id}` : `row-${index}`} item={item} homeFeed={homeFeed} />
            ))}
          </div>

          {query.isError && (
            <QueryError
              error={query.error}
              retry={() =>
                void (query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch())
              }
            />
          )}

          <div ref={loadMoreRef} aria-hidden={!query.hasNextPage} />

          <LoadMore
            hasNext={!!query.hasNextPage && !isAccessDenied(query.error)}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </>
      )}
    </div>
  );
}
