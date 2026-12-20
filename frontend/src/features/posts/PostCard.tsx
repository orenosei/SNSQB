import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  FileText,
  Globe2,
  LockKeyhole,
  MessageCircle,
  Pencil,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { UserHoverCard } from "../../components/ui/UserHoverCard";
import { errorMessage } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import type { PostResponseDto } from "../social/types";
import { deletePost, refreshPosts } from "./api";
import { ReactionPicker } from "./ReactionPicker";
import { visibilityLabels } from "./PostForm";
import { ReportButton } from "../reports/ReportButton";
import { LecturerNoteEditor } from "./LecturerNoteEditor";

function PostText({ content, detail }: { content: string; detail: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const lines = content.split("\n");
  const preview = Array.from(lines.slice(0, 5).join("\n")).slice(0, 320).join("");
  const collapsed = !detail && !expanded && preview.length < content.length;

  return (
    <div>
      <p className="x-post-text">{collapsed ? `${preview.trimEnd()}…` : content}</p>
      {collapsed && (
        <button type="button" className="x-post-read-more" onClick={() => setExpanded(true)}>
          Xem thêm
        </button>
      )}
    </div>
  );
}

export function PostCard({
  post,
  detail = false,
}: {
  post: PostResponseDto;
  detail?: boolean;
}) {
  const me = useProfile();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [noting, setNoting] = useState(false);
  const owner =
    validId(post.author?.user_id) && post.author.user_id === me.data?.user_id;
  const id = post.post_id;
  const remove = useMutation({
    mutationFn: () => deletePost(id!),
    onSuccess: async () => {
      setConfirm(false);
      if (detail) navigate("/my-posts", { replace: true });
      await refreshPosts(client);
    },
  });
  const PrivacyIcon =
    post.visibility === "ONLY_ME"
      ? LockKeyhole
      : post.visibility === "FRIENDS"
        ? Users
        : Globe2;

  const roleLabel = post.author?.role && {
    STUDENT: "Sinh viên", LECTURER: "Giảng viên", ADMIN: "Quản trị viên", SYSTEM: "Hệ thống",
  }[post.author.role];
  const authorName = post.author?.full_name || (post.author?.role === "SYSTEM" ? "Hệ thống" : "Thành viên");
  const authorId = post.author?.role !== "SYSTEM" ? post.author?.user_id : undefined;
  const authorHref = validId(authorId) ? `/users/${authorId}` : undefined;

  return (
    <article
      className={`x-post ${detail ? "x-post-detail" : ""}`}
      aria-label={`Bài viết của ${authorName}`}
    >
      <div className="x-post-avatar-col">
        <UserHoverCard
          userId={authorId}
          name={authorName}
          avatarUrl={post.author?.avatar_url}
        >
          {authorHref ? (
            <Link to={authorHref} aria-label={authorName}>
              <Avatar name={authorName} url={post.author?.avatar_url} frame={post.author?.frame_url} />
            </Link>
          ) : <Avatar name={authorName} url={post.author?.avatar_url} frame={post.author?.frame_url} />}
        </UserHoverCard>
      </div>

      <div className="x-post-body-col">
        {post.post_type === "LEADERBOARD_HONOR" && <p className="x-post-meta">Vinh danh bảng xếp hạng</p>}
        <div className="x-post-header">
          <div className="x-post-author-row">
            <UserHoverCard
              userId={authorId}
              name={authorName}
              avatarUrl={post.author?.avatar_url}
            >
              {authorHref ? <Link to={authorHref}><strong>{authorName}</strong></Link> : <strong>{authorName}</strong>}
            </UserHoverCard>
            {roleLabel && roleLabel !== authorName && <span className="x-post-meta">{roleLabel}</span>}
            <span className="x-post-meta">
              <span>·</span>
              <time
                dateTime={post.created_at}
                title={formatTime(post.created_at)}
              >
                {formatTime(post.created_at)}
              </time>
              {post.visibility && (
                <>
                  <span>·</span>
                  <PrivacyIcon size={13} aria-hidden="true" />
                  <span>{visibilityLabels[post.visibility]}</span>
                </>
              )}
            </span>
          </div>
          {owner && validId(id) && (
            <div className="x-post-owner-actions">
              <Link
                className="x-icon-btn"
                to={`/posts/${id}/edit`}
                aria-label="Sửa bài viết"
              >
                <Pencil size={16} />
              </Link>
              <button
                type="button"
                className="x-icon-btn"
                onClick={() => {
                  remove.reset();
                  setConfirm(true);
                }}
                aria-label="Xóa bài viết"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {post.subject_name && (
          <span className="x-subject-pill">{post.subject_name}</span>
        )}

        {post.content && <PostText key={id} content={post.content} detail={detail} />}

        {!!post.media_urls?.length && (
          <div
            className={`x-post-media ${post.media_urls.length > 1 ? "x-post-media-multi" : ""}`}
          >
            {post.media_urls.map((media, index) => {
              const url = imageUrl(media.url);
              if (!url) {
                return (
                  <p key={index} className="x-post-meta" style={{ padding: "8px 12px" }}>
                    Tệp đính kèm không có đường dẫn hợp lệ.
                  </p>
                );
              }
              if (media.type === "IMAGE") {
                return (
                  <a
                    key={media.key || index}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Mở ảnh ${index + 1}`}
                  >
                    <img
                      src={url}
                      alt={media.name || `Ảnh đính kèm ${index + 1}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </a>
                );
              }
              if (media.type === "VIDEO") {
                return (
                  <video
                    key={media.key || index}
                    src={url}
                    controls
                    preload="metadata"
                    aria-label={media.name || "Video đính kèm"}
                  />
                );
              }
              return (
                <a
                  className="x-document-link"
                  href={url}
                  key={media.key || index}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText size={16} />
                  <span>{media.name || "Mở tệp đính kèm"}</span>
                </a>
              );
            })}
          </div>
        )}

        {post.lecturer_note && (
          <aside className="x-lecturer-note">
            <div className="x-lecturer-note-title">
              <BookOpen size={14} />
              <span>Ghi chú của giảng viên</span>
            </div>
            <p>{post.lecturer_note}</p>
          </aside>
        )}

        {validId(id) && (
          <>
            <div className="x-action-bar">
              <Link
                className="x-action-btn"
                to={`/posts/${id}`}
                state={detail ? state : { backTo: pathname + search }}
                aria-label="Bình luận"
              >
                <MessageCircle size={17} />
                <span>{post.comment_count ?? 0}</span>
              </Link>

              <ReactionPicker
                postId={id}
                count={post.react_count}
                reacted={post.reacted_by_me}
                currentReaction={post.my_reaction}
              />

              <button
                type="button"
                className="x-action-btn"
                aria-label="Sao chép liên kết bài viết"
                title="Sao chép liên kết"
                onClick={() => {
                  const url = `${window.location.origin}/posts/${id}`;
                  void navigator.clipboard?.writeText(url).then(
                    () => toast.success("Đã sao chép liên kết bài viết"),
                    () => toast.error("Chưa thể sao chép liên kết"),
                  );
                }}
              >
                <Share2 size={17} />
              </button>
              {!owner && <ReportButton targetType="POST" targetId={id} iconOnly />}
            </div>
            {me.data?.role === "LECTURER" && post.post_type === "QUESTION_APPROVED_NOTIFICATION" &&
              post.can_edit_lecturer_note === true && (
              <button
                type="button"
                className="x-action-btn self-end"
                onClick={() => setNoting(true)}
              >
                {post.lecturer_note ? "Sửa nhận xét" : "Nhận xét"}
              </button>
            )}
          </>
        )}
      </div>

      {confirm && (
        <ConfirmDialog
          title="Xóa bài viết?"
          description="Bài viết và các tệp đính kèm liên quan sẽ bị xóa. Bạn có chắc muốn tiếp tục?"
          confirmLabel="Xóa bài viết"
          pending={remove.isPending}
          error={remove.isError ? errorMessage(remove.error) : undefined}
          onConfirm={() => remove.mutate()}
          onClose={() => setConfirm(false)}
        />
      )}
      {noting && validId(id) && (
        <LecturerNoteEditor
          postId={id}
          initial={post.lecturer_note}
          onClose={() => setNoting(false)}
        />
      )}
    </article>
  );
}
