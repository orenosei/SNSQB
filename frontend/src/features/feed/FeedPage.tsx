import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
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
import { usePost } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import { PostForm } from "../posts/PostForm";
import type { ActivityFeedItemDto } from "../social/types";
import { useFeed, useNewFeedCount } from "./api";

function FeedItem({ item }: { item: ActivityFeedItemDto }) {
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
    return <PostCard post={post.data} />;
  }

  const authorName = item.actor?.full_name || (item.actor?.role === "SYSTEM" ? "Hệ thống" : "Một thành viên");
  const labels = {
    LEADERBOARD_HONOR_PUBLISHED: "được vinh danh trên bảng xếp hạng",
    SESSION_RESOLVED_APPROVED: "có phiên đóng góp được duyệt",
    EARNED_BADGE: "vừa đạt huy hiệu",
    REACHED_MILESTONE: "vừa đạt cột mốc mới",
    CREATED_POST: "vừa chia sẻ bài viết",
    PUBLISHED_LECTURE_VIDEO: "vừa chia sẻ video bài giảng",
  };

  return (
    <div className="x-activity-row">
      <Avatar name={authorName} url={item.actor?.avatar_url} />
      <div className="x-activity-content">
        <p>
          <strong>{authorName}</strong>{" "}
          {item.action_type ? labels[item.action_type] : "có hoạt động mới"}.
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

export function FeedPage() {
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
  const items = (
    isAccessDenied(query.error) ? [] : query.data?.pages.flatMap((page) => page.items || []) || []
  ).filter((item) => {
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
      (filter === "VIDEO" && item.action_type === "PUBLISHED_LECTURE_VIDEO"),
  );

  return (
    <div className="x-feed-page">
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
          tabs={feedTabs}
          activeId={filter}
          onChange={setFilter}
          ariaLabel="Lọc bảng tin"
        />
      </StickyHeader>

      <PostForm onSaved={setCreated} />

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
              <FeedItem key={item.feed_id || index} item={item} />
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
