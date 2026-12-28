import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ImagePlus, Send, X } from "lucide-react";
import { Link, useParams } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog, useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { UserHoverCard } from "../../components/ui/UserHoverCard";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { ApiError, errorMessage } from "../../lib/api";
import { useBackTarget } from "../../lib/useBackTarget";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { AttachmentUpload, useAttachmentUpload } from "../media/AttachmentUpload";
import { countWords, socialWordLimit } from "./textLimits";
import { uploadMedia } from "../media/api";
import { useProfile } from "../profile/api";
import { ReportButton } from "../reports/ReportButton";
import type { CommentResponseDto, CreateCommentRequest } from "../social/types";
import {
  addComment,
  commentKey,
  commentContextKey,
  useCommentContext,
  deleteComment,
  editComment,
  refreshPosts,
  useComments,
} from "./api";

type DiscussionTarget = CreateCommentRequest["target_type"];
const TargetContext = createContext<DiscussionTarget>("POST");

function CommentEditor({
  postId,
  parentId,
  initial,
  onDone,
  onCancel,
  compact = false,
}: {
  postId: number;
  parentId?: number;
  initial?: CommentResponseDto;
  onDone?: () => void;
  onCancel?: () => void;
  compact?: boolean;
}) {
  const targetType = useContext(TargetContext);
  const [content, setContent] = useState(initial?.content || "");
  const [media, setMedia] = useState(initial?.media_url || "");
  const [validation, setValidation] = useState("");
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const upload = useAttachmentUpload(
    async (file, options) => {
      const uploaded = await uploadMedia(file, "COMMENT", options);
      if (uploaded.type !== "IMAGE")
        throw new ApiError("Tệp tải lên không được máy chủ nhận dạng là ảnh.");
      return uploaded.url || "";
    },
    setMedia,
  );
  const words = countWords(content);
  const overLimit = words > socialWordLimit && content !== initial?.content;
  const mutation = useMutation({
    mutationFn: () =>
      validId(initial?.comment_id)
        ? editComment(initial.comment_id, {
            ...(content !== initial.content ? { content } : {}),
            media_url: media,
          })
        : addComment({
            target_type: targetType,
            target_id: postId,
            parent_comment_id: parentId,
            content,
            ...(media ? { media_url: media } : {}),
          }),
    onSuccess: async () => {
      setContent("");
      setMedia("");
      await Promise.all([
        client.invalidateQueries({ queryKey: commentKey(postId, targetType) }),
        client.invalidateQueries({ queryKey: commentContextKey }),
        refreshPosts(client),
      ]);
      onDone?.();
    },
  });
  const pending = upload.pending || mutation.isPending;
  const removeImage = useConfirmAction();
  const discard = useDiscardConfirmation(content !== (initial?.content || "") || media !== (initial?.media_url || "") ||
    !!upload.remaining.length, () => onCancel?.());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || overLimit || upload.remaining.length) return;
    setValidation("");
    if (!content.trim() && !media) {
      setValidation("Bình luận cần có nội dung hoặc ảnh đính kèm.");
      return;
    }
    mutation.mutate();
  }

  const counter = (
    <p className="x-post-meta" id={`${id}-words`}>
      {words}/{socialWordLimit} từ{overLimit && " · Bình luận vượt quá 500 từ."}
    </p>
  );

  return (
    <form
      className={compact ? "x-comment-editor x-comment-editor-compact" : "x-comment-editor"}
      onSubmit={submit}
      aria-label={
        initial
          ? "Sửa bình luận"
          : parentId
            ? "Viết phản hồi"
            : "Viết bình luận"
      }
    >
      <label className="sr-only" htmlFor={id}>
        {initial
          ? "Nội dung bình luận đã sửa"
          : parentId
            ? "Nội dung phản hồi"
            : "Nội dung bình luận"}
      </label>
      <textarea
        id={id}
        aria-describedby={`${id}-words`}
        aria-invalid={overLimit || undefined}
        rows={compact ? 1 : 2}
        placeholder={
          parentId ? "Viết phản hồi của bạn…" : compact ? "Viết bình luận…" : "Đăng câu trả lời của bạn…"
        }
        value={content}
        disabled={pending}
        onChange={(event) => setContent(event.target.value)}
      />
      {!compact && counter}
      {media && (
        <div className="x-attachment-item">
          {imageUrl(media) && <img src={imageUrl(media)} alt="Ảnh bình luận" />}
          <span className="x-attachment-name">Ảnh đính kèm</span>
          <button
            type="button"
            className="x-icon-btn"
            aria-label="Gỡ ảnh bình luận"
            disabled={pending}
            onClick={() => removeImage.request({
              title: "Gỡ ảnh bình luận?",
              description: "Ảnh sẽ bị gỡ khỏi bản soạn bình luận.",
              confirmLabel: "Gỡ ảnh",
              onConfirm: () => setMedia(""),
            })}
          >
            <X size={15} />
          </button>
        </div>
      )}
      <div className="x-comment-editor-actions">
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="Chọn ảnh bình luận"
          disabled={pending || !!upload.remaining.length}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload.upload([file]);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          className="x-tool-btn"
          disabled={pending || !!upload.remaining.length}
          aria-label="Đính kèm ảnh bình luận"
          onClick={() => fileInput.current?.click()}
        >
          <ImagePlus size={18} />
        </button>
        <div className="inline-actions">
          {compact && counter}
          {onCancel && (
            <button
              className="button button-secondary"
              type="button"
              disabled={pending}
              onClick={discard.close}
            >
              Hủy
            </button>
          )}
          <button
            type="submit"
            className="button button-primary"
            disabled={pending || overLimit || !!upload.remaining.length}
          >
            <Send size={15} />
            {pending
              ? "Đang xử lý…"
              : initial
                ? "Lưu bình luận"
                : parentId
                  ? "Phản hồi"
                  : compact ? "Gửi" : "Trả lời"}
          </button>
        </div>
      </div>
      <AttachmentUpload label="Tiến độ tải ảnh bình luận" upload={upload} />
      {(validation || mutation.isError) && (
        <ErrorNotice
          message={validation || errorMessage(mutation.error)}
        />
      )}
      {removeImage.dialog}
      {discard.dialog}
    </form>
  );
}

const FocusComment = createContext<number | undefined>(undefined);

function containsComment(comment: CommentResponseDto, focus?: number): boolean {
  return focus !== undefined && (comment.comment_id === focus ||
    !!comment.replies?.some(reply => containsComment(reply, focus)));
}

function CommentThread({
  comment,
  postId,
  depth = 0,
}: {
  comment: CommentResponseDto;
  postId: number;
  depth?: number;
}) {
  const targetType = useContext(TargetContext);
  const me = useProfile();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const focus = useContext(FocusComment);
  const focused = focus !== undefined && focus === comment.comment_id;
  const itemRef = useRef<HTMLDivElement>(null);
  const preview = comment.replies ?? [];
  const [showReplies, setShowReplies] = useState(
    () => preview.some(reply => containsComment(reply, focus)),
  );
  const [loadReplies, setLoadReplies] = useState(false);
  const hasMoreReplies = comment.has_more_replies ??
    (comment.reply_count === undefined || comment.reply_count > preview.length);
  useEffect(() => {
    if (focused) itemRef.current?.focus();
  }, [focused]);
  const [confirm, setConfirm] = useState(false);
  const replies = useComments(
    postId,
    comment.comment_id,
    "oldest",
    showReplies && loadReplies && validId(comment.comment_id),
    targetType,
  );
  const owner =
    validId(comment.author?.user_id) &&
    comment.author.user_id === me.data?.user_id;
  const remove = useMutation({
    mutationFn: () => deleteComment(comment.comment_id!),
    onSuccess: async () => {
      setConfirm(false);
      await Promise.all([
        client.invalidateQueries({ queryKey: commentKey(postId, targetType) }),
        client.invalidateQueries({ queryKey: commentContextKey }),
        refreshPosts(client),
      ]);
    },
  });

  const authorId = comment.author?.role === "SYSTEM" ? undefined : comment.author?.user_id;
  const authorName = comment.author?.full_name || (comment.author?.role === "SYSTEM" ? "Hệ thống" : "Thành viên");
  const visibleReplies = new Map<number | string, CommentResponseDto>();
  const fetched = replies.data?.pages.flatMap(page => page.items ?? []);
  const usePreview = !fetched || (replies.hasNextPage && !!focus);
  [...(usePreview ? preview : []), ...(fetched ?? [])].forEach((reply, index) => {
    if (reply.comment_id !== comment.comment_id) {
      const key = reply.comment_id ?? `row-${index}`;
      const previous = visibleReplies.get(key);
      visibleReplies.set(key, previous?.replies?.length && !reply.replies?.length
        ? { ...reply, replies: previous.replies }
        : reply);
    }
  });
  return (
    <div ref={itemRef} tabIndex={focused ? -1 : undefined} aria-current={focused ? "location" : undefined} className={`x-comment-item ${depth > 0 ? "x-comment-reply" : ""}`}>
      <div className="x-comment-avatar-col">
        <Avatar
          name={authorName}
          url={comment.author?.avatar_url}
          frame={comment.author?.frame_url}
        />
        {showReplies && <span className="x-thread-line" aria-hidden="true" />}
      </div>
      <div className="x-comment-body">
        <div className="x-comment-meta">
          {validId(authorId) ? (
            <UserHoverCard userId={authorId} name={authorName} avatarUrl={comment.author?.avatar_url}>
              <Link to={`/users/${authorId}`}>{authorName}</Link>
            </UserHoverCard>
          ) : <strong>{authorName}</strong>}
          <span>·</span>
          {validId(comment.comment_id) ? (
            <Link to={`/comments/${comment.comment_id}`}
              state={{ backTo: targetType === "POST" ? `/posts/${postId}` : undefined }}
              aria-label="Mở bình luận">
              <time dateTime={comment.created_at}>{formatTime(comment.created_at)}</time>
            </Link>
          ) : <time dateTime={comment.created_at}>{formatTime(comment.created_at)}</time>}
        </div>

        <p className="x-comment-text">
          {comment.deleted ? "Bình luận đã được xóa." : comment.content}
        </p>

        {!comment.deleted && imageUrl(comment.media_url) && (
          <a
            href={imageUrl(comment.media_url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              className="x-comment-image"
              src={imageUrl(comment.media_url)}
              alt="Ảnh đính kèm bình luận"
              loading="lazy"
            />
          </a>
        )}

        {!comment.deleted && validId(comment.comment_id) && (
          <div className="x-comment-tools">
            <button type="button" onClick={() => setReplying(!replying)}>
              Trả lời
            </button>
            {!owner && (
              <ReportButton
                targetType="COMMENT"
                targetId={comment.comment_id!}
              />
            )}
            {owner && (
              <>
                <button type="button" onClick={() => setEditing(!editing)}>
                  Sửa bình luận
                </button>
                <button
                  type="button"
                  onClick={() => {
                    remove.reset();
                    setConfirm(true);
                  }}
                >
                  Xóa bình luận
                </button>
              </>
            )}
          </div>
        )}

        {editing && (
          <CommentEditor
            postId={postId}
            initial={comment}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        )}
        {replying && (
          <CommentEditor
            postId={postId}
            parentId={comment.comment_id}
            onDone={() => {
              setReplying(false);
              setLoadReplies(true);
              setShowReplies(true);
            }}
            onCancel={() => setReplying(false)}
          />
        )}
        {validId(comment.comment_id) && (showReplies || preview.length > 0 || hasMoreReplies) && (
          <button
            type="button"
            className="x-reply-toggle"
            aria-expanded={showReplies}
            onClick={() => {
              if (!showReplies && !preview.length && hasMoreReplies) setLoadReplies(true);
              setShowReplies(!showReplies);
            }}
          >
            {showReplies
              ? "Ẩn phản hồi"
              : `Xem phản hồi${comment.reply_count !== undefined ? ` (${comment.reply_count})` : ""}`}
          </button>
        )}

        {showReplies && (
          <div className="x-reply-list">
            {[...visibleReplies.values()].map((reply, index) => (
              <CommentThread key={reply.comment_id ?? index} comment={reply} postId={postId} depth={depth + 1} />
            ))}
            {loadReplies && replies.isPending && <Loading label="Đang tải phản hồi…" />}
            {loadReplies && replies.isError && (
              <QueryError error={replies.error} retry={() => void (
                replies.isFetchNextPageError ? replies.fetchNextPage() : replies.refetch()
              )} />
            )}
            <LoadMore
              hasNext={loadReplies ? !!replies.hasNextPage : hasMoreReplies}
              pending={replies.isFetching}
              load={() => {
                if (loadReplies) void replies.fetchNextPage();
                else setLoadReplies(true);
              }}
            />
          </div>
        )}
      </div>

      {confirm && (
        <ConfirmDialog
          title="Xóa bình luận?"
          description="Bình luận sẽ bị xóa. Các phản hồi được hiển thị theo kết quả từ máy chủ."
          confirmLabel="Xóa bình luận"
          pending={remove.isPending}
          error={remove.isError ? errorMessage(remove.error) : undefined}
          onClose={() => setConfirm(false)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </div>
  );
}

export function CommentSection({
  postId,
  targetType = "POST",
  collapsible = false,
  embedded = false,
}: {
  postId: number;
  targetType?: DiscussionTarget;
  collapsible?: boolean;
  embedded?: boolean;
}) {
  return (
    <TargetContext.Provider value={targetType}>
      <DiscussionContent key={`${targetType}:${postId}`} postId={postId} collapsible={collapsible} embedded={embedded} />
    </TargetContext.Provider>
  );
}

function DiscussionContent({ postId, collapsible, embedded }: { postId: number; collapsible: boolean; embedded: boolean }) {
  const compact = collapsible || embedded;
  const targetType = useContext(TargetContext);
  const [sort, setSort] = useState("newest");
  const [expanded, setExpanded] = useState(!collapsible);
  const [opened, setOpened] = useState(!collapsible);
  const region = useId();
  const query = useComments(postId, undefined, sort, expanded, targetType);

  const sortControl = (
    <SelectMenu
      variant={compact ? "compact" : "pill"}
      ariaLabel="Sắp xếp bình luận"
      value={sort}
      onChange={setSort}
      options={[{ value: "newest", label: "Mới nhất" }, { value: "oldest", label: "Cũ nhất" }]}
    />
  );
  const comments = opened && (
    <>
      <CommentEditor postId={postId} compact={compact} />
      {query.isPending ? <Loading label="Đang tải bình luận…" /> : (
        <>
          {!query.isError && !query.data?.pages.some((page) => page.items?.length) && (
            <p className={compact ? "x-post-meta x-discussion-empty" : "x-post-meta"}
              style={compact ? undefined : { padding: "24px 16px" }}>Chưa có bình luận</p>
          )}
          {query.data?.pages.flatMap((page) => page.items || []).map((comment, index) => (
            <CommentThread key={comment.comment_id || index} comment={comment} postId={postId} />
          ))}
          {query.isError && <QueryError error={query.error} retry={() => void query.refetch()} />}
          <LoadMore hasNext={!!query.hasNextPage} pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()} />
        </>
      )}
    </>
  );
  return (
    <section className="x-comments-section" aria-label={collapsible ? undefined : "Bình luận"}
      aria-labelledby={collapsible ? `${region}-heading` : undefined}>
      <div className="x-comments-bar">
        {!embedded && <h2 id={collapsible ? `${region}-heading` : undefined}>Thảo luận</h2>}
        {collapsible ? (
          <div className="x-comments-header-actions">
            {expanded && sortControl}
            <button type="button" className="x-icon-btn x-discussion-collapse"
              aria-expanded={expanded} aria-controls={region}
              aria-label={expanded ? "Thu gọn thảo luận" : "Mở thảo luận"}
              onClick={() => {
                setOpened(true);
                setExpanded(!expanded);
              }}>
              <ChevronDown size={17} aria-hidden="true" />
            </button>
          </div>
        ) : sortControl}
      </div>
      {collapsible ? <div id={region} hidden={!expanded}>{comments}</div> : comments}
    </section>
  );
}

function buildCommentContext(items: CommentResponseDto[], focus: number) {
  const entries = new Map<number, CommentResponseDto>();
  function collect(comment: CommentResponseDto, parent?: number) {
    const id = comment.comment_id;
    if (!validId(id)) return;
    const { replies, ...data } = comment;
    entries.set(id, { ...entries.get(id), ...data, parent_comment_id: data.parent_comment_id ?? parent });
    replies?.forEach(reply => collect(reply, id));
  }
  items.forEach(item => collect(item));
  const target = entries.get(focus);
  if (!target) return;
  const parentIds = new Set<number>();
  let root = target;
  while (validId(root.parent_comment_id) && !parentIds.has(root.parent_comment_id)) {
    const parent = entries.get(root.parent_comment_id);
    if (!parent) break;
    parentIds.add(parent.comment_id!);
    root = parent;
  }
  function branch(comment: CommentResponseDto, seen: ReadonlySet<number>): CommentResponseDto {
    const id = comment.comment_id!;
    const next = new Set(seen).add(id);
    return {
      ...comment,
      replies: [...entries.values()]
        .filter(reply => reply.parent_comment_id === id && !next.has(reply.comment_id!))
        .map(reply => branch(reply, next)),
    };
  }
  return { target, thread: branch(root, new Set()) };
}

export function CommentContextPage() {
  const { commentId } = useParams();
  const id = routeId(commentId);
  const query = useCommentContext(id);
  const backTo = useBackTarget("/notifications", [
    "/notifications", /^\/notifications\/\d+$/, /^\/posts\/\d+$/,
  ]);
  const result = id && query.data ? buildCommentContext(query.data, id) : undefined;
  const type = result?.target.target_type;
  const targetId = result?.target.target_id;
  const supported = type === "POST" || type === "QUESTION" || type === "SESSION" || type === "BADGE_AWARD";
  return (
    <div className="x-feed-page">
      <StickyHeader title="Chuỗi bình luận" backTo={backTo} />
      {!id ? <ErrorNotice message="Mã bình luận không hợp lệ." /> :
        query.isPending ? <Loading label="Đang tải chuỗi bình luận…" /> :
        query.error ? <QueryError error={query.error} retry={() => void query.refetch()} /> :
        !result || !supported || !validId(targetId) ? (
          <ErrorNotice message="Bình luận không còn hiển thị hoặc bạn không có quyền truy cập." />
        ) : (
          <section className="x-comments-section" aria-label="Chuỗi bình luận liên quan">
            {(type === "POST" || type === "SESSION") && (
              <Link className="x-activity-link" to={type === "POST" ? `/posts/${targetId}` : `/practice/${targetId}`}>
                {type === "POST" ? "Xem bài viết" : "Xem bộ câu hỏi"}
              </Link>
            )}
            <TargetContext.Provider value={type}>
              <FocusComment.Provider value={id}>
                <CommentThread key={id} comment={result.thread} postId={targetId} />
              </FocusComment.Provider>
            </TargetContext.Provider>
          </section>
        )}
    </div>
  );
}
