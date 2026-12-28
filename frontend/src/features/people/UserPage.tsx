import { useBackTarget } from "../../lib/useBackTarget";
import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate, useParams } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ErrorNotice, Loading } from "../../components/Feedback";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage } from "../../lib/api";
import { routeId, validId } from "../../lib/cursor";
import { createDirectConversation } from "../chat/api";
import { useUserPosts } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import { useProfile } from "../profile/api";
import { ReportButton } from "../reports/ReportButton";
import { usePublicProfile, useRelationship } from "./api";
import { RelationshipActions } from "./RelationshipActions";

export function UserPage() {
  const backTo = useBackTarget("/friends", ["/search"]);
  const { userId } = useParams();
  const id = routeId(userId);
  const me = useProfile();
  const publicId = me.isSuccess && validId(me.data.user_id) && id !== me.data.user_id
    ? id
    : undefined;
  const profile = usePublicProfile(publicId);
  const relation = useRelationship(publicId);
  const navigate = useNavigate();
  const client = useQueryClient();

  const chat = useMutation({
    mutationFn: createDirectConversation,
    onSuccess: async (value) => {
      await client.invalidateQueries({ queryKey: ["conversations"] });
      if (value.conversation_id) navigate(`/chat?id=${value.conversation_id}`);
    },
  });

  if (!id) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Trang cá nhân" backTo={backTo} />
        <div style={{ padding: 16 }}>
          <ErrorNotice message="Mã người dùng không hợp lệ." />
        </div>
      </div>
    );
  }
  if (id === me.data?.user_id) return <Navigate to="/me" replace />;
  if (me.isPending) return <Loading label="Đang tải hồ sơ…" />;
  if (!publicId)
    return <QueryError error={me.error} retry={() => void me.refetch()} />;

  const data = profile.data;
  const counts = relation.data?.counts;
  const cover = imageUrl(data?.cover_url);

  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Trang cá nhân"
        backTo={backTo}
      />

      {profile.isPending ? (
        <Loading />
      ) : (
        <>
          {profile.error && (
            <QueryError
              error={profile.error}
              retry={() => void profile.refetch()}
            />
          )}

          <section aria-label="Thông tin thành viên">
            <div
              className="x-profile-cover"
              style={
                cover
                  ? { backgroundImage: `url(${JSON.stringify(cover)})` }
                  : undefined
              }
            />
            <div className="x-profile-identity">
              <div className="x-profile-avatar-row">
                <div className="x-profile-avatar-ring">
                  <Avatar
                    large
                    name={data?.full_name}
                    url={data?.avatar_url}
                    frame={data?.frame_url}
                  />
                </div>
                <div className="x-profile-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={chat.isPending}
                    onClick={() => chat.mutate(id)}
                  >
                    Nhắn tin
                  </button>
                  <ReportButton targetType="USER" targetId={id} iconOnly />
                </div>
              </div>

              <div className="x-profile-name-row">
                <h2>{data?.full_name || "Trang cá nhân"}</h2>
              </div>
              <p className="x-profile-handle">
                {data?.role === "STUDENT"
                  ? "Sinh viên"
                  : data?.role === "LECTURER"
                    ? "Giảng viên"
                    : "Thành viên"}
                {data?.school_faculty ? ` · ${data.school_faculty}` : ""}
              </p>

              {data?.bio && <p className="x-profile-bio">{data.bio}</p>}

              <div className="x-profile-counts">
                <span>
                  <strong>{counts?.friends_count ?? "—"}</strong> bạn bè
                </span>
                <span>
                  <strong>{counts?.followers_count ?? "—"}</strong> người theo dõi
                </span>
                <span>
                  <strong>{counts?.following_count ?? "—"}</strong> đang theo dõi
                </span>
              </div>

              <div className="x-profile-relationship">
                <RelationshipActions userId={id} profile={data} />
              </div>
              {chat.isError && (
                <ErrorNotice message={errorMessage(chat.error)} />
              )}
            </div>
          </section>

          {relation.isError ? (
            <QueryError
              error={relation.error}
              retry={() => void relation.refetch()}
            />
          ) : relation.data?.relationship_with_me?.blocked === true ? (
            <EmptyState
              title="Bạn đang chặn người dùng này"
              description="Nội dung sẽ không hiển thị trong khi chặn. Bạn có thể bỏ chặn ở phía trên."
            />
          ) : (
            profile.isSuccess && relation.isSuccess &&
            relation.data?.relationship_with_me?.blocked === false && (
              <PublicContent key={id} userId={id} />
            )
          )}
        </>
      )}
    </div>
  );
}

function PublicContent({ userId }: { userId: number }) {
  const panelId = useId();
  const [tab, setTab] = useState<"posts" | "sessions">("posts");
  return (
    <>
      <TabBar
        tabs={[
          { id: "posts", panelId: `${panelId}-posts`, label: "Bài viết" },
          { id: "sessions", panelId: `${panelId}-sessions`, label: "Bộ câu hỏi" },
          { id: "badges", label: "Huy hiệu", to: `/users/${userId}/badges` },
        ]}
        activeId={tab}
        onChange={(next) => {
          if (next === "posts" || next === "sessions") setTab(next);
        }}
        ariaLabel="Nội dung thành viên"
      />
      <div className="contents" id={`${panelId}-${tab}`} role="tabpanel" aria-labelledby={`${panelId}-${tab}-label`}>
        {tab === "posts" ? (
          <PublicPosts userId={userId} />
        ) : (
          <section className="public-posts" aria-label="Bộ câu hỏi">
            <EmptyState
              title="Bộ câu hỏi công khai chưa khả dụng"
              description="Hiện bạn chỉ có thể xem các bộ câu hỏi do chính mình đóng góp."
            />
          </section>
        )}
      </div>
    </>
  );
}

function PublicPosts({ userId }: { userId: number }) {
  const query = useUserPosts(userId);
  const posts = query.data?.pages.flatMap((page) => page.items || []) || [];
  return (
    <section aria-label="Bài viết đã chia sẻ">
      {query.isPending ? (
        <Loading label="Đang tải bài viết…" />
      ) : (
        <>
          {!posts.length && !query.isError && (
            <EmptyState
              title="Chưa có bài viết hiển thị"
              description="Chỉ những bài viết mà bạn được phép xem mới xuất hiện ở đây."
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
    </section>
  );
}
