import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Flag, ImagePlus, MoreHorizontal, Pencil, Send, Trash2, X } from "lucide-react";
import { Link, useParams } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog, discardConfirmation, useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { FeedTimestamp } from "../feed/FeedTimestamp";
import { UserHoverCard } from "../../components/ui/UserHoverCard";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { ApiError, errorMessage } from "../../lib/api";
import { closestOverlay, overlayPortalHost } from "../../lib/overlay";
import { useBackTarget } from "../../lib/useBackTarget";
import { nextCursor, routeId, validId, type CursorPage } from "../../lib/cursor";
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
  commentThreadKey,
  fetchComments,
  useCommentContext,
  deleteComment,
  editComment,
  refreshPosts,
  useComments,
} from "./api";

type DiscussionTarget = CreateCommentRequest["target_type"];
const TargetContext = createContext<DiscussionTarget>("POST");
type ReplyTarget = { id: number; name: string; onSent: () => void };
export const CommentDraftContext = createContext<((id: string, dirty: boolean) => void) | null>(null);
const ModalReply = createContext<((target: ReplyTarget) => void) | null>(null);

function CommentEditor({
  postId,
  parentId,
  initial,
  onDone,
  onCancel,
  compact = false,
  docked = false,
  recipient,
  onDraftChange,
}: {
  postId: number;
  parentId?: number;
  initial?: CommentResponseDto;
  onDone?: () => void;
  onCancel?: () => void;
  compact?: boolean;
  docked?: boolean;
  recipient?: string;
  onDraftChange?: (draft: { dirty: boolean; pending: boolean }) => void;
}) {
  const targetType = useContext(TargetContext);
  const reportDraft = useContext(CommentDraftContext);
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
        throw new ApiError("Không nhận diện được ảnh. Hãy chọn tệp ảnh khác.");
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
            ...(media !== (initial.media_url || "") ? { media_url: media } : {}),
          })
        : addComment({
            target_type: targetType,
            target_id: postId,
            parent_comment_id: parentId,
            content,
            ...(media ? { media_url: media } : {}),
          }),
    onSuccess: async (updated) => {
      reportDraft?.(id, false);
      if (validId(initial?.comment_id)) {
        function updateThread(items: CommentResponseDto[]): CommentResponseDto[] {
          return items.map(item => item.comment_id === initial?.comment_id
            ? { ...item, content: updated?.content ?? content, media_url: updated?.media_url ?? media }
            : item.replies?.length ? { ...item, replies: updateThread(item.replies) } : item);
        }
        client.setQueriesData<InfiniteData<CursorPage<CommentResponseDto>>>(
          { queryKey: commentKey(postId, targetType) },
          cached => cached && ({ ...cached, pages: cached.pages.map(page => ({ ...page, items: updateThread(page.items ?? []) })) }),
        );
        client.setQueriesData<CommentResponseDto[]>({ queryKey: commentThreadKey(postId, targetType) }, cached => cached && updateThread(cached));
        client.setQueriesData<CommentResponseDto[]>({ queryKey: commentContextKey }, cached => cached && updateThread(cached));
        onDone?.();
      } else {
        setContent("");
        setMedia("");
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: commentKey(postId, targetType) }),
        client.invalidateQueries({ queryKey: commentContextKey }),
        refreshPosts(client),
      ]);
      await client.invalidateQueries({ queryKey: commentThreadKey(postId, targetType) });
      if (!initial) onDone?.();
    },
  });
  const pending = upload.pending || mutation.isPending;
  const removeImage = useConfirmAction();
  const dirty = content !== (initial?.content || "") || media !== (initial?.media_url || "") ||
    upload.pending || !!upload.remaining.length;
  useLayoutEffect(() => {
    reportDraft?.(id, dirty);
    return () => reportDraft?.(id, false);
  }, [reportDraft, id, dirty]);
  useLayoutEffect(() => {
    onDraftChange?.({ dirty, pending });
  }, [onDraftChange, dirty, pending]);
  const discard = useDiscardConfirmation(dirty, () => onCancel?.());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || overLimit || upload.remaining.length) return;
    setValidation("");
    if (!content.trim() && !media) {
      setValidation("Nhập bình luận hoặc đính kèm ảnh.");
      return;
    }
    mutation.mutate();
  }

  const counter = (docked ? words >= socialWordLimit * 0.9 : !!content.trim()) && (
    <p className="x-post-meta" id={`${id}-words`}>
      {words}/{socialWordLimit} từ{overLimit && " · Bình luận vượt quá 500 từ."}
    </p>
  );

  return (
    <form
      className={docked ? "x-comment-editor x-comment-editor-docked" : compact || (!initial && !parentId) ? "x-comment-editor x-comment-editor-compact" : "x-comment-editor"}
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
      {docked && recipient && (
        <div className="x-comment-compose-recipient">
          <span>Trả lời <strong>@{recipient}</strong></span>
          <button type="button" className="x-icon-btn" aria-label="Hủy trả lời" title="Hủy trả lời"
            disabled={pending} onClick={onCancel}><X size={16} /></button>
        </div>
      )}
      <textarea
        id={id}
        aria-describedby={counter ? `${id}-words` : undefined}
        aria-invalid={overLimit || undefined}
        rows={compact || (!initial && !parentId) ? 1 : 2}
        autoFocus={!docked && (!!initial || !!parentId)}
        placeholder={
          docked ? "Viết bình luận..." : parentId ? "Viết phản hồi của bạn…" : compact ? "Viết bình luận…" : "Đăng câu trả lời của bạn…"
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
          {compact && !docked && counter}
          {onCancel && !docked && (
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
            className={docked ? "x-icon-btn x-comment-send" : "button button-primary"}
            aria-label={docked ? pending ? "Đang gửi bình luận" : "Gửi bình luận" : undefined}
            title={docked ? "Gửi bình luận" : undefined}
            disabled={pending || (!content.trim() && !media) || overLimit || !!upload.remaining.length || (!!initial && content === (initial.content || "") && media === (initial.media_url || ""))}
          >
            <Send size={15} />
            {!docked && (pending
              ? "Đang xử lý…"
              : initial
                ? "Lưu bình luận"
                : parentId
                  ? "Phản hồi"
                  : compact ? "Gửi" : "Trả lời")}
          </button>
        </div>
      </div>
      {docked && counter}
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

function authorLabel(comment: CommentResponseDto) {
  return comment.author?.full_name || (comment.author?.role === "SYSTEM" ? "Hệ thống" : "Thành viên");
}

function hasUnloadedReplies(comment: CommentResponseDto) {
  return comment.has_more_replies ??
    (comment.reply_count === undefined || comment.reply_count > (comment.replies?.length ?? 0));
}

function previewThread(root: CommentResponseDto) {
  const queue = [root];
  const seen = new Set([root.comment_id]);
  let complete = true;
  for (const parent of queue) {
    complete &&= !hasUnloadedReplies(parent);
    for (const child of parent.replies ?? []) {
      if (validId(child.comment_id) && seen.has(child.comment_id)) continue;
      if (validId(child.comment_id)) seen.add(child.comment_id);
      queue.push({ ...child, parent_comment_id: child.parent_comment_id ?? parent.comment_id });
    }
  }
  return { replies: queue.slice(1), complete };
}

async function loadThread(root: CommentResponseDto, postId: number, targetType: DiscussionTarget, signal: AbortSignal) {
  const queue = [root];
  const seen = new Set([root.comment_id]);
  for (const parent of queue) {
    const parentId = parent.comment_id;
    let children = parent.replies ?? [];
    if (validId(parentId) && hasUnloadedReplies(parent)) {
      const fetched: CommentResponseDto[] = [];
      let cursor: number | undefined;
      const cursors = new Set<number>();
      do {
        const page = await fetchComments(postId, parentId, "oldest", targetType, signal, cursor);
        fetched.push(...(page.items ?? []));
        cursor = nextCursor(page, cursor);
        if (cursor === undefined || cursors.has(cursor)) break;
        cursors.add(cursor);
      } while (true);
      children = fetched;
    }
    for (const child of children) {
      if (validId(child.comment_id) && seen.has(child.comment_id)) continue;
      if (validId(child.comment_id)) seen.add(child.comment_id);
      queue.push({ ...child, parent_comment_id: child.parent_comment_id ?? parentId });
    }
  }
  return queue.slice(1);
}

function CommentThread({ comment, postId }: { comment: CommentResponseDto; postId: number }) {
  const targetType = useContext(TargetContext);
  const focus = useContext(FocusComment);
  const preview = previewThread(comment);
  const [expanded, setExpanded] = useState(() => preview.replies.some(reply => reply.comment_id === focus && focus !== undefined));
  const [opened, setOpened] = useState(expanded);
  const region = useId();
  const thread = useQuery({
    queryKey: [...commentThreadKey(postId, targetType), comment.comment_id],
    enabled: expanded && !preview.complete && validId(comment.comment_id),
    queryFn: ({ signal }) => loadThread(comment, postId, targetType, signal),
  });
  const allReplies = preview.complete ? preview.replies : thread.data ?? preview.replies;
  const complete = preview.complete || !!thread.data;
  const rows = [...allReplies];
  const byId = new Map(rows.filter(reply => validId(reply.comment_id)).map(reply => [reply.comment_id, reply]));
  // Keep the linked comment and its ancestors available in the context view.
  if (focus !== undefined && focus !== comment.comment_id && !byId.has(focus)) {
    for (const reply of preview.replies) {
      if (!validId(reply.comment_id) || byId.has(reply.comment_id)) continue;
      byId.set(reply.comment_id, reply);
      rows.push(reply);
    }
  }
  rows.sort((a, b) => (Date.parse(a.created_at ?? "") || 0) - (Date.parse(b.created_at ?? "") || 0) ||
    (a.comment_id ?? 0) - (b.comment_id ?? 0));
  const count = rows.filter(reply => !reply.deleted).length;
  const canExpand = rows.length > 0 || !complete;
  const toggle = validId(comment.comment_id) && (expanded || canExpand) && (
    <button type="button" className="x-reply-toggle" aria-expanded={expanded} aria-controls={region}
      onClick={() => { setOpened(true); setExpanded(value => !value); }}>
      {expanded ? "Ẩn phản hồi" : complete && count > 0 ? `Xem ${count} phản hồi` : "Xem phản hồi"}
    </button>
  );
  const openReplies = () => { setOpened(true); setExpanded(true); };
  return (
    <div className="x-comment-thread">
      <CommentRow comment={comment} postId={postId} replyToggle={toggle} onReplyAdded={openReplies} />
      <div id={region} className="x-reply-list" hidden={!expanded}>
        {opened && <>
          {rows.map((reply, index) => {
            const parent = reply.parent_comment_id === comment.comment_id ? undefined : byId.get(reply.parent_comment_id);
            return <CommentRow key={reply.comment_id ?? `reply-${index}`} comment={reply} postId={postId}
              isReply parent={parent} lastReply={index === rows.length - 1} onReplyAdded={openReplies} />;
          })}
          {expanded && !preview.complete && (thread.isPending ? <Loading label="Đang tải phản hồi…" /> :
            thread.isError ? <QueryError error={thread.error} retry={() => void thread.refetch()} /> : null)}
        </>}
      </div>
    </div>
  );
}

function CommentMenu({ children }: { children: ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [placement, setPlacement] = useState<{ container?: HTMLElement; boundary?: HTMLElement }>();
  return (
    <DropdownMenu.Root modal={false} onOpenChange={open => {
      if (!open) return;
      const container = overlayPortalHost(trigger.current);
      const boundary = trigger.current?.closest<HTMLElement>(".x-post-overlay-scroll") ?? closestOverlay(trigger.current) ?? undefined;
      setPlacement({ container, boundary });
    }}>
      <DropdownMenu.Trigger asChild>
        <button ref={trigger} type="button" className="x-icon-btn x-comment-menu-trigger" aria-label="Tùy chọn bình luận">
          <MoreHorizontal size={18} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={placement?.container}>
        <DropdownMenu.Content className="home-feed-menu x-comment-menu" side="right" align="start"
          collisionBoundary={placement?.boundary} sideOffset={4} collisionPadding={4}
          sticky="always" hideWhenDetached>
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function CommentRow({
  comment,
  postId,
  isReply = false,
  parent,
  lastReply,
  replyToggle,
  onReplyAdded,
}: {
  comment: CommentResponseDto;
  postId: number;
  isReply?: boolean;
  parent?: CommentResponseDto;
  lastReply?: boolean;
  replyToggle?: ReactNode;
  onReplyAdded: () => void;
}) {
  const replyInModal = useContext(ModalReply);
  const targetType = useContext(TargetContext);
  const me = useProfile();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const focus = useContext(FocusComment);
  const focused = focus !== undefined && focus === comment.comment_id;
  const itemRef = useRef<HTMLDivElement>(null);
  const returnFocus = useCallback(() => itemRef.current?.querySelector<HTMLElement>(".x-comment-menu-trigger"), []);
  useEffect(() => {
    if (focused) itemRef.current?.focus();
  }, [focused]);
  const [confirm, setConfirm] = useState(false);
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
      await client.invalidateQueries({ queryKey: commentThreadKey(postId, targetType) });
    },
  });

  const authorId = comment.author?.role === "SYSTEM" ? undefined : comment.author?.user_id;
  const authorName = authorLabel(comment);
  return (
    <div ref={itemRef} tabIndex={focused ? -1 : undefined} aria-current={focused ? "location" : undefined} data-last-reply={lastReply || undefined} className={`x-comment-item ${isReply ? "x-comment-reply" : ""}`}>
      <div className="x-comment-avatar-col">
        <Avatar
          name={authorName}
          url={comment.author?.avatar_url}
          frame={comment.author?.frame_url}
        />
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
              <FeedTimestamp value={comment.created_at} />
            </Link>
          ) : <FeedTimestamp value={comment.created_at} />}
        </div>

        {editing && (
          <CommentEditor
            postId={postId}
            initial={comment}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        )}
        {!editing && <>
          <p className="x-comment-text">
            {!comment.deleted && parent && (
              <>
                {validId(parent.author?.user_id) && parent.author.role !== "SYSTEM"
                  ? <Link className="x-comment-mention" to={`/users/${parent.author.user_id}`}>@{authorLabel(parent)}</Link>
                  : <span className="x-comment-mention">@{authorLabel(parent)}</span>}
                {comment.content && " "}
              </>
            )}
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

        </>}
        <div className="x-comment-tools">
          {!editing && !comment.deleted && validId(comment.comment_id) && (
            <button type="button" onClick={() => {
              if (replyInModal) replyInModal({ id: comment.comment_id!, name: authorName, onSent: onReplyAdded });
              else setReplying(value => !value);
            }}>Trả lời</button>
          )}
          {!comment.deleted && !editing && validId(comment.comment_id) && (owner ? (
            <CommentMenu>
              <DropdownMenu.Item className="home-feed-menu-item" onSelect={() => { setReplying(false); setEditing(true); }}>
                <Pencil size={16} aria-hidden="true" /> Sửa bình luận
              </DropdownMenu.Item>
              <DropdownMenu.Item className="home-feed-menu-item home-post-delete" onSelect={() => { remove.reset(); setConfirm(true); }}>
                <Trash2 size={16} aria-hidden="true" /> Xóa bình luận
              </DropdownMenu.Item>
            </CommentMenu>
          ) : (
            <ReportButton targetType="COMMENT" targetId={comment.comment_id} renderTrigger={openReport => (
              <CommentMenu>
                <DropdownMenu.Item className="home-feed-menu-item" onSelect={openReport}>
                  <Flag size={16} aria-hidden="true" /> Báo cáo
                </DropdownMenu.Item>
              </CommentMenu>
            )} />
          ))}
          {replyToggle}
        </div>
        {replying && (
          <CommentEditor
            postId={postId}
            parentId={comment.comment_id}
            onDone={() => {
              setReplying(false);
              onReplyAdded();
            }}
            onCancel={() => setReplying(false)}
          />
        )}

      </div>

      {confirm && (
        <ConfirmDialog
          title="Xóa bình luận?"
          description="Nội dung và ảnh của bình luận sẽ bị ẩn. Các phản hồi có thể vẫn hiển thị."
          confirmLabel="Xóa"
          returnFocus={returnFocus}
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
  count,
  composerHost,
  focusCommentId,
}: {
  postId: number;
  targetType?: DiscussionTarget;
  collapsible?: boolean;
  embedded?: boolean;
  count?: number;
  composerHost?: HTMLElement | null;
  focusCommentId?: number;
}) {
  return (
    <TargetContext.Provider value={targetType}>
      <DiscussionContent key={`${targetType}:${postId}`} postId={postId} collapsible={collapsible} embedded={embedded} count={count} composerHost={composerHost} focusCommentId={focusCommentId} />
    </TargetContext.Provider>
  );
}

function DiscussionContent({ postId, collapsible, embedded, count, composerHost, focusCommentId }: {
  postId: number; collapsible: boolean; embedded: boolean; count?: number; composerHost?: HTMLElement | null; focusCommentId?: number;
}) {
  const compact = collapsible || embedded;
  const targetType = useContext(TargetContext);
  const [reply, setReply] = useState<ReplyTarget>();
  const [draft, setDraft] = useState({ dirty: false, pending: false });
  const changeRecipient = useConfirmAction();

  function selectReply(target?: ReplyTarget) {
    if (draft.pending) return;
    if (target?.id === reply?.id) {
      if (target) setReply(target);
      return;
    }
    if (!draft.dirty) {
      setReply(target);
      return;
    }
    changeRecipient.request({
      ...discardConfirmation,
      description: "Nội dung và ảnh chưa gửi trong bản nháp này sẽ bị bỏ.",
      onConfirm: () => setReply(target),
    });
  }
  const profile = useProfile();
  useEffect(() => {
    if (reply) composerHost?.querySelector("textarea")?.focus();
  }, [reply, composerHost]);
  const [expanded, setExpanded] = useState(!collapsible);
  const [opened, setOpened] = useState(!collapsible);
  const region = useId();
  const query = useComments(postId, undefined, undefined, expanded, targetType);

  const roots = query.data?.pages.flatMap(page => page.items ?? []) ?? [];
  const visibleTarget = focusCommentId !== undefined && roots.some(root =>
    root.comment_id === focusCommentId || previewThread(root).replies.some(reply => reply.comment_id === focusCommentId));
  const context = useCommentContext(query.isSuccess && !visibleTarget ? focusCommentId : undefined);
  const result = focusCommentId && context.data ? buildCommentContext(context.data, focusCommentId) : undefined;
  const linked = result?.target.target_type === targetType && result.target.target_id === postId ? result.thread : undefined;
  const existingRoot = linked && roots.find(root => root.comment_id === linked.comment_id);
  const merged = linked && existingRoot && focusCommentId
    ? buildCommentContext([linked, existingRoot], focusCommentId)?.thread ?? linked
    : linked;
  const listed = merged ? [merged, ...roots.filter(root => root.comment_id !== merged.comment_id)] : roots;

  const comments = opened && (
    <>
      {composerHost === undefined && <CommentEditor postId={postId} compact={compact} />}
      {query.isPending ? <Loading label="Đang tải bình luận…" /> : (
        <>
          {!query.isError && !listed.length && !context.isFetching && (
            <p className={compact ? "x-post-meta x-discussion-empty" : "x-post-meta"}
              style={compact ? undefined : { padding: "24px 16px" }}>Chưa có bình luận</p>
          )}
          <FocusComment.Provider value={focusCommentId}>
            {listed.map((comment, index) => (
              <CommentThread key={comment === merged ? `linked-${focusCommentId}` : comment.comment_id || index}
                comment={comment} postId={postId} />
            ))}
          </FocusComment.Provider>
          {focusCommentId && context.isFetching && <Loading label="Đang tìm bình luận…" />}
          {focusCommentId && !visibleTarget && (context.isError || (context.isSuccess && !linked)) && (
            <ErrorNotice message="Bình luận này hiện không khả dụng." />
          )}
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
      {(!embedded || collapsible) && <div className="x-comments-bar">
        {!embedded && <h2 id={collapsible ? `${region}-heading` : undefined}>Thảo luận{count != null && <span className="x-discussion-count"> {count}</span>}</h2>}
        {collapsible ? (
          <div className="x-comments-header-actions">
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
        ) : null}
      </div>}
      <ModalReply.Provider value={composerHost ? selectReply : null}>
        {collapsible ? <div id={region} hidden={!expanded}>{comments}</div> : comments}
      </ModalReply.Provider>
      {composerHost && createPortal(
        <div className="x-comment-composer">
          <Avatar name={profile.data?.full_name} url={profile.data?.avatar_url} frame={profile.data?.frame_url} />
          <CommentEditor key={reply?.id ?? "root"} postId={postId} compact docked parentId={reply?.id} recipient={reply?.name}
            onDraftChange={setDraft} onCancel={reply ? () => selectReply() : undefined}
            onDone={() => { reply?.onSent(); setReply(undefined); }} />
        </div>,
        composerHost,
      )}
      {changeRecipient.dialog}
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
