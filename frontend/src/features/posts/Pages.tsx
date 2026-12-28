import { Plus } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { useProfile } from "../profile/api";
import { usePost, useUserPosts } from "./api";
import { CommentSection } from "./Comments";
import { PostCard } from "./PostCard";
import { PostForm } from "./PostForm";

export function PostDetailPage() {
  const { postId } = useParams();
  const [params] = useSearchParams();
  const id = routeId(postId);
  const query = usePost(id);
  const backTo = useBackTarget("/", [
    "/me",
    "/my-posts",
    "/notifications",
    /^\/notifications\/\d+$/,
    "/search",
    "/videos",
    /^\/users\/\d+$/,
  ]);

  if (!id) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Bài viết" backTo={backTo} />
        <div style={{ padding: "16px" }}>
          <ErrorNotice message="Mã bài viết không hợp lệ." />
        </div>
      </div>
    );
  }

  return (
    <div className="x-feed-page">
      <StickyHeader title="Bài viết" backTo={backTo} />
      {query.isPending ? (
        <Loading label="Đang tải bài viết…" />
      ) : query.error || !query.data ? (
        <QueryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <PostCard post={query.data} detail />
          <CommentSection postId={id} count={query.data.comment_count} focusCommentId={routeId(params.get("comment") ?? undefined)} />
        </>
      )}
    </div>
  );
}

export function PostEditorPage() {
  const [params] = useSearchParams();
  const { postId } = useParams();
  const navigate = useNavigate();
  const me = useProfile();
  const id = routeId(postId);
  const query = usePost(id);
  const backPath = id ? `/posts/${id}` : "/";

  if (postId && !id) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Bài viết" backTo="/" />
        <div style={{ padding: "16px" }}>
          <ErrorNotice message="Mã bài viết không hợp lệ." />
        </div>
      </div>
    );
  }
  if (id && (query.isPending || me.isPending)) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Chỉnh sửa bài viết" backTo={backPath} />
        <Loading label="Đang tải bài viết…" />
      </div>
    );
  }
  if (id && (query.error || !query.data)) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Chỉnh sửa bài viết" backTo={backPath} />
        <QueryError error={query.error} retry={() => void query.refetch()} />
      </div>
    );
  }
  if (
    id &&
    (!validId(me.data?.user_id) ||
      query.data?.author?.user_id !== me.data.user_id)
  ) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Chỉnh sửa bài viết" backTo={backPath} />
        <div style={{ padding: "16px" }}>
          <ErrorNotice message="Bạn chỉ được chỉnh sửa bài viết của chính mình." />
        </div>
      </div>
    );
  }

  return (
    <div className="x-feed-page">
      <StickyHeader
        title={id ? "Chỉnh sửa bài viết" : "Tạo bài viết mới"}
        backTo={backPath}
      />
      <PostForm
        key={id ?? "new"}
        defaultType={
          params.get("type") === "video" ? "LEARNING_VIDEO" : "SOCIAL_POST"
        }
        initial={query.data}
        onSaved={(savedId) =>
          navigate(validId(savedId) ? `/posts/${savedId}` : "/my-posts")
        }
        onCancel={() => navigate(backPath)}
      />
    </div>
  );
}

export function MyPostsPage() {
  const query = useUserPosts(undefined, true);
  const posts = query.data?.pages.flatMap((page) => page.items || []) || [];

  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Bài viết của bạn"
        backTo="/me"
        rightAction={
          <Link to="/posts/new" className="button button-primary">
            <Plus size={16} />
            <span>Viết bài</span>
          </Link>
        }
      />
      {query.isPending ? (
        <Loading label="Đang tải bài viết…" />
      ) : (
        <>
          {posts.length === 0 && !query.isError && (
            <EmptyState
              title="Chưa có bài viết"
              action={
                <Link to="/posts/new" className="button button-primary">
                  Viết bài đầu tiên
                </Link>
              }
            />
          )}
          <div className="x-post-list">
            {posts.map((post, index) => (
              <PostCard key={post.post_id || index} post={post} />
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
          <LoadMore
            hasNext={!!query.hasNextPage}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </>
      )}
    </div>
  );
}
