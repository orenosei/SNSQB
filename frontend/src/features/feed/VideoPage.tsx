import { useSubjects } from "../academic/api";
import { AcademicPage, SubjectSelect } from "../academic/components";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { api, type ApiEnvelope, unwrap } from "../../lib/api";
import { nextCursor, routeId, validId } from "../../lib/cursor";
import { PostCard } from "../posts/PostCard";
import { useProfile } from "../profile/api";
import type { CursorPaginationDto, PostResponseDto } from "../social/types";

interface VideoList {
  items?: PostResponseDto[];
  pagination?: CursorPaginationDto;
}

export function VideoPage() {
  const me = useProfile();
  const [params, setParams] = useSearchParams();
  const subject = params.get("subject_id") || "";
  const subjects = useSubjects();
  const query = useInfiniteQuery({
    queryKey: ["video-posts", routeId(subject)],
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) =>
      unwrap(
        await api.get<ApiEnvelope<VideoList>>("/video-posts", {
          signal,
          params: { subject_id: routeId(subject), after: pageParam, limit: 3 },
        }),
      ),
    getNextPageParam: (last, _pages, cursor, used) => {
      const next = nextCursor(last, cursor);
      return used.includes(next) ? undefined : next;
    },
  });
  const items = [...new Map(
    (query.data?.pages.flatMap((page) => page.items || []) || [])
      .filter((item) => validId(item.post_id)).map((item) => [item.post_id, item]),
  ).values()];

  const content = (
    <>
      <div className="academic-filters">
        <SubjectSelect subjects={subjects.data} value={subject}
          onChange={(value) => setParams(value ? { subject_id: value } : {})} />
      </div>
      {subjects.isError && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}

      {query.isPending ? (
        <Loading label="Đang tải video…" />
      ) : !items.length && !query.isError ? (
        <EmptyState
          title="Chưa có video bài giảng"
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
    </>
  );
  if (me.data?.role === "STUDENT") {
    return <AcademicPage className="learning-video-page">{content}</AcademicPage>;
  }
  return (
    <div className="x-feed-page">
      <StickyHeader title="Video bài giảng" backTo="/question-bank"
        rightAction={me.data?.role === "LECTURER" ? (
          <Link className="button button-primary" to="/posts/new?type=video">
            <Plus size={16} /><span>Đăng video</span>
          </Link>
        ) : undefined} />
      {content}
    </div>
  );
}
