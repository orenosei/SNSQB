import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  BadgeCheck,
  BookOpen,
  FileText,
  Globe2,
  Info,
  LockKeyhole,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Play,
  Share2,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/ui/Toast";
import { UserHoverCard } from "../../components/ui/UserHoverCard";
import { errorMessage } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import type { PostResponseDto } from "../social/types";
import { FeedTimestamp } from "../feed/FeedTimestamp";
import { deletePost, refreshPosts } from "./api";
import { LikeButton } from "./LikeButton";
import { visibilityLabels } from "./PostForm";
import { ReportButton } from "../reports/ReportButton";
import { postOverlayUrl } from "./postOverlayUrl";
import { LecturerNoteEditor } from "./LecturerNoteEditor";

function PostText({ content, detail, renderText }: { content: string; detail: boolean; renderText?: (text: string) => ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const lines = content.split("\n");
  const preview = Array.from(lines.slice(0, 5).join("\n")).slice(0, 320).join("");
  const collapsed = !detail && !expanded && preview.length < content.length;
  const visible = collapsed ? `${preview.trimEnd()}…` : content;

  return (
    <div>
      <p className="x-post-text">{renderText ? renderText(visible) : visible}</p>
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
  renderText,
  compactPreview = false,
  inOverlay = false,
  homeFeed = false,
  feedTitle,
}: {
  post: PostResponseDto;
  detail?: boolean;
  renderText?: (text: string) => ReactNode;
  compactPreview?: boolean;
  inOverlay?: boolean;
  homeFeed?: boolean;
  feedTitle?: string;
}) {
  const me = useProfile();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = location;
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [noting, setNoting] = useState(false);
  const [imagePreview, setImagePreview] = useState<{ url: string; title: string }>();
  const owner =
    validId(post.author?.user_id) && post.author.user_id === me.data?.user_id;
  const id = post.post_id;
  const overlay = validId(id) ? postOverlayUrl(location, id) : undefined;
  const editTo = validId(id) && (!detail || inOverlay) ? postOverlayUrl(location, id, true) : `/posts/${id}/edit`;
  const overlayState = { postOverlay: true };
  const remove = useMutation({
    mutationFn: () => deletePost(id!),
    onSuccess: async () => {
      setConfirm(false);
      if (inOverlay) navigate(postOverlayUrl(location), { replace: true });
      else if (detail) navigate("/my-posts", { replace: true });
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
  const approved = post.post_type === "QUESTION_APPROVED_NOTIFICATION";
  const honor = post.post_type === "LEADERBOARD_HONOR";
  const lectureVideo = post.post_type === "LEARNING_VIDEO";
  const systemStyle = (homeFeed || inOverlay) && (post.author?.role === "SYSTEM" || approved || honor);
  const SystemIcon = approved ? BadgeCheck : honor ? Trophy : Info;
  const status = approved ? "Đã duyệt vào ngân hàng" : honor ? "Vinh danh bảng xếp hạng" : undefined;
  const videoTitle = homeFeed && lectureVideo && feedTitle && feedTitle.trim() !== post.content?.trim() ? feedTitle : undefined;
  function confirmRemoval() {
    remove.reset();
    setConfirm(true);
  }

  return (
    <article
      className={`x-post${detail ? " x-post-detail" : ""}${systemStyle ? " home-system-post" : ""}`}
      aria-label={`Bài viết của ${authorName}`}
      onClick={!detail && overlay ? event => {
        const target = event.target;
        if (event.defaultPrevented || !(target instanceof Element) || !event.currentTarget.contains(target) ||
          target.closest("a, button, input, video, dialog, [role=menuitem]") ||
          window.getSelection()?.toString()) return;
        navigate(overlay, { state: overlayState });
      } : undefined}
    >
      <div className="x-post-avatar-col">
        {systemStyle ? (
          <span className="home-event-icon" data-tone={honor ? "honor" : approved ? "approved" : undefined}>
            <SystemIcon size={21} aria-hidden="true" />
          </span>
        ) : <UserHoverCard
          userId={authorId}
          name={authorName}
          avatarUrl={post.author?.avatar_url}
        >
          {authorHref ? (
            <Link to={authorHref} aria-label={authorName}>
              <Avatar name={authorName} url={post.author?.avatar_url} frame={post.author?.frame_url} />
            </Link>
          ) : <Avatar name={authorName} url={post.author?.avatar_url} frame={post.author?.frame_url} />}
        </UserHoverCard>}
      </div>

      <div className="x-post-body-col">
        {!homeFeed && honor && <p className="x-post-meta">Vinh danh bảng xếp hạng</p>}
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
              {(!homeFeed || post.created_at) && <span aria-hidden="true">·</span>}
              {compactPreview && overlay ? (
                <Link className="x-post-permalink" to={overlay} state={overlayState} aria-label="Mở bài viết đầy đủ">
                  {post.created_at ? <FeedTimestamp value={post.created_at} /> : <span>Chi tiết</span>}
                </Link>
              ) : <FeedTimestamp value={post.created_at} />}
              {post.visibility && (
                <>
                  <span>·</span>
                  <PrivacyIcon size={13} aria-hidden="true" />
                  <span>{visibilityLabels[post.visibility]}</span>
                </>
              )}
            </span>
          </div>
          {owner && validId(id) && (homeFeed ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild><button type="button" className="x-icon-btn home-post-menu-trigger" aria-label="Thao tác bài viết">
                <MoreHorizontal size={19} aria-hidden="true" />
              </button></DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content className="home-feed-menu" align="end" sideOffset={6} collisionPadding={12}>
                  <DropdownMenu.Item asChild className="home-feed-menu-item">
                    <Link to={editTo} replace={inOverlay} state={inOverlay || !detail ? overlayState : undefined}><Pencil size={16} aria-hidden="true" /> Sửa bài viết</Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item className="home-feed-menu-item home-post-delete" onSelect={confirmRemoval}>
                    <Trash2 size={16} aria-hidden="true" /> Xóa bài viết
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : <div className="x-post-owner-actions">
              <Link
                className="x-icon-btn"
                to={editTo} replace={inOverlay} state={inOverlay || !detail ? overlayState : undefined}
                aria-label="Sửa bài viết"
              >
                <Pencil size={16} />
              </Link>
              <button
                type="button"
                className="x-icon-btn"
                onClick={confirmRemoval}
                aria-label="Xóa bài viết"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {homeFeed || inOverlay ? ((status || post.subject_name || post.subject_code) && (
          <div className="home-post-context">
            {status && <span className="home-event-status" data-tone={honor ? "honor" : "approved"}>{status}</span>}
            {(post.subject_code || post.subject_name) && <span className="x-subject-pill"
              title={post.subject_code ? post.subject_name : undefined}>{post.subject_code || post.subject_name}</span>}
          </div>
        )) : post.subject_name && <span className="x-subject-pill">{post.subject_name}</span>}

        {videoTitle && <h2 className="home-video-title">{videoTitle}</h2>}

        {post.content && <PostText key={id} content={post.content} detail={detail} renderText={renderText} />}

        {!compactPreview && !!post.media_urls?.length && (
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
                const title = media.name || `Ảnh đính kèm ${index + 1}`;
                return (
                  <button
                    type="button"
                    key={media.key || index}
                    className="x-post-image-trigger"
                    aria-haspopup="dialog"
                    aria-label={`Mở ảnh ${index + 1}`}
                    onClick={() => setImagePreview({ url, title })}
                  >
                    <img
                      src={url}
                      alt={title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                );
              }
              if (media.type === "VIDEO") {
                if (homeFeed) {
                  const seconds = typeof media.duration === "number" && media.duration > 0 && Number.isFinite(media.duration)
                    ? Math.floor(media.duration) : undefined;
                  const duration = seconds !== undefined
                    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : undefined;
                  return (
                    <div className="home-video" key={media.key || index}>
                      <video src={url} poster={imageUrl(media.thumbnail_url)} controls playsInline
                        preload={media.thumbnail_url ? "none" : "metadata"}
                        aria-label={videoTitle || media.name || "Video đính kèm"} />
                      {duration && <span className="home-video-duration"><Play size={14} aria-hidden="true" />{duration}</span>}
                    </div>
                  );
                }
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

        {imagePreview && (
          <Modal
            className="x-post-image-dialog"
            title={imagePreview.title}
            onClose={() => setImagePreview(undefined)}
          >
            <img className="x-post-image-full" src={imagePreview.url} alt={imagePreview.title} referrerPolicy="no-referrer" />
          </Modal>
        )}

        {homeFeed && approved && validId(post.session_id) && (
          <Link className="home-study-action" to={`/practice/${post.session_id}`}>
            <BookOpen size={17} aria-hidden="true" /> Luyện tập ngay
          </Link>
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
              <LikeButton
                postId={id}
                count={post.react_count}
                reacted={post.reacted_by_me}
                currentReaction={post.my_reaction}
              />

              <Link
                className="x-action-btn"
                to={detail && !inOverlay ? `/posts/${id}` : overlay!}
                replace={inOverlay}
                state={detail && !inOverlay ? state : overlayState}
                onClick={inOverlay ? event => {
                  event.preventDefault();
                  document.getElementById("post-overlay-comments")?.scrollIntoView({ block: "start" });
                } : undefined}
                aria-label="Bình luận"
              >
                <MessageCircle size={17} />
                <span>{post.comment_count ?? 0}</span>
              </Link>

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
