import { useInfiniteQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router";
import { Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { api, type ApiEnvelope, unwrap } from "../../lib/api";
import { nextCursor } from "../../lib/cursor";
import { PostCard } from "../posts/PostCard";
import { useProfile } from "../profile/api";
import type { CursorPaginationDto, PostResponseDto } from "../social/types";

interface VideoList {
  items?: PostResponseDto[];
  pagination?: CursorPaginationDto;
}

export function VideoPage() {
  const me = useProfile();
  const query = useInfiniteQuery({
    queryKey: ["video-posts"],
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.get<ApiEnvelope<VideoList>>("/video-posts", {
          params: { after: pageParam, limit: 3 },
        }),
      ),
    getNextPageParam: (last, _pages, cursor) => nextCursor(last, cursor),
  });
  const items = query.data?.pages.flatMap((page) => page.items || []) || [];

  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Video bài giảng"
        subtitle="Nội dung do giảng viên chia sẻ"
        backTo="/question-bank"
        rightAction={
          me.data?.role === "LECTURER" ? (
            <Link className="button button-primary" to="/posts/new?type=video">
              <Plus size={16} />
              <span>Đăng video</span>
            </Link>
          ) : undefined
        }
      />

      {query.isPending ? (
        <Loading label="Đang tải video…" />
      ) : !items.length && !query.isError ? (
        <EmptyState
          title="Chưa có video bài giảng"
          description="Video bài giảng từ giảng viên sẽ xuất hiện tại đây."
          action={
            <Link to="/question-bank" className="button button-secondary">
              Khám phá câu hỏi
            </Link>
          }
        />
      ) : (
        <div className="x-post-list">
          {items.map((item) => (
            <PostCard key={item.post_id} post={item} />
          ))}
        </div>
      )}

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

      <LoadMore
        hasNext={!!query.hasNextPage}
        pending={query.isFetchingNextPage}
        load={() => void query.fetchNextPage()}
      />
    </div>
  );
}
