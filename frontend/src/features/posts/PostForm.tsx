import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "react-router";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, FileText, Globe2, ImagePlus, LoaderCircle, LockKeyhole, Paperclip, Send, Users, Video, X } from "lucide-react";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog, discardConfirmation, useConfirmAction } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { Tooltip } from "../../components/teaching/ui/tooltip";
import { errorMessage } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { useSubjects } from "../academic/api";
import { AttachmentUpload, useAttachmentUpload } from "../media/AttachmentUpload";
import { postImageLimit } from "../media/validation";
import { uploadPostAttachment } from "../media/api";
import { cancelLectureUpload, uploadLecture, validateLectureFile } from "../media/lectureUpload";
import { useProfile } from "../profile/api";
import type {
  CreatePostRequest,
  MediaItem,
  PostResponseDto,
} from "../social/types";
import { createPost, editPost, refreshPosts } from "./api";
import { countWords, socialWordLimit } from "./textLimits";

export const visibilityLabels = {
  PUBLIC: "Công khai",
  FRIENDS: "Bạn bè",
  ONLY_ME: "Chỉ mình tôi",
};

const visibilityIcons = { PUBLIC: Globe2, FRIENDS: Users, ONLY_ME: LockKeyhole };
const attachmentActions = [
  { label: "Thêm ảnh", Icon: ImagePlus, accept: "image/*" },
  { label: "Thêm video", Icon: Video, accept: "video/*" },
  { label: "Đính kèm tệp", Icon: Paperclip, accept: "" },
];
const lectureAttachmentAction = { label: "Thêm video bài giảng", Icon: Video, accept: "video/mp4,video/webm" };

export function PostForm({
  initial,
  onSaved,
  onCancel,
  defaultType = "SOCIAL_POST",
  homeFeed = false,
}: {
  initial?: PostResponseDto;
  onSaved?: (id?: number) => void;
  onCancel?: () => void;
  defaultType?: "SOCIAL_POST" | "LEARNING_VIDEO";
  homeFeed?: boolean;
}) {
  const profile = useProfile();
  const lecturer = profile.data?.role === "LECTURER";
  const [postType, setPostType] = useState<"SOCIAL_POST" | "LEARNING_VIDEO">(
    defaultType,
  );
  const [subject, setSubject] = useState("");
  const isVideo = !initial && lecturer && postType === "LEARNING_VIDEO";
  const subjects = useSubjects(isVideo);
  const client = useQueryClient();
  const [content, setContent] = useState(initial?.content || "");
  const [visibility, setVisibility] = useState<
    NonNullable<CreatePostRequest["visibility"]>
  >(initial?.visibility || "PUBLIC");
  const [media, setMedia] = useState<MediaItem[]>(initial?.media_urls || []);
  const [original] = useState(() => ({ content, visibility, media, postType }));
  const navigatingAfterSave = useRef(false);
  const [validation, setValidation] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const composerText = useRef<HTMLTextAreaElement>(null);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [lecture, setLecture] = useState<{ id: string; file: File }>();
  const [cancelLecture, setCancelLecture] = useState<string>();
  const removal = useConfirmAction();
  const [progress, setProgress] = useState(0);
  const controller = useRef<AbortController>(null);
  const startedUpload = useRef<string | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  useLayoutEffect(() => {
    const textarea = composerText.current;
    if (!homeFeed || !textarea || CSS.supports("field-sizing", "content")) return;
    if (!content) return;
    // Measure intrinsic text height independently of the animated minimum.
    textarea.style.minHeight = "0";
    textarea.style.height = "auto";
    const height = textarea.scrollHeight;
    textarea.style.minHeight = "";
    textarea.style.height = `${height}px`;
    return () => { textarea.style.height = ""; };
  }, [homeFeed, content]);

  const cancelUpload = useMutation({
    mutationFn: cancelLectureUpload,
    onSuccess: () => {
      setCancelLecture(undefined);
      setLecture(undefined);
      setProgress(0);
    },
  });
  const publishVideo = useMutation({
    mutationFn: async (session: { id: string; file: File }) => {
      const abort = new AbortController();
      controller.current = abort;
      try {
        return await uploadLecture(
          session.id,
          session.file,
          abort.signal,
          setProgress,
          startedUpload.current === session.id,
          () => { startedUpload.current = session.id; },
        );
      } finally {
        if (controller.current === abort) controller.current = null;
      }
    },
    onSuccess: (uploaded) => {
      setMedia((items) => [
        ...items.filter((item) => item.type !== "VIDEO"),
        uploaded,
      ]);
      setLecture(undefined);
    },
  });
  const upload = useAttachmentUpload(uploadPostAttachment, (uploaded) => {
    setMedia((items) => [...items, uploaded]);
  });
  const id = useId();
  const words = countWords(content);
  const overLimit = words > socialWordLimit && content !== initial?.content;
  const save = useMutation({
    mutationFn: () =>
      initial && validId(initial.post_id)
        ? editPost(initial.post_id, {
            ...(content !== initial.content ? { content } : {}),
            visibility,
            media_urls: media,
          })
        : createPost({
            content,
            visibility,
            media_urls: media,
            post_type: isVideo ? "LEARNING_VIDEO" : "SOCIAL_POST",
            ...(isVideo ? { subject_id: Number(subject) } : {}),
          }),
    onSuccess: async (post) => {
      if (!initial) {
        setContent("");
        setMedia([]);
      }
      await refreshPosts(client);
      navigatingAfterSave.current = true;
      onSaved?.(post?.post_id ?? initial?.post_id);
    },
  });

  const pending =
    upload.pending ||
    save.isPending ||
    publishVideo.isPending ||
    cancelUpload.isPending;
  const dirty = !!onCancel && (
    content !== original.content || visibility !== original.visibility ||
    JSON.stringify(media) !== JSON.stringify(original.media) ||
    postType !== original.postType || !!subject || !!lecture ||
    upload.pending || upload.remaining.length > 0
  );
  const attachmentsDisabled = pending || !!lecture || upload.remaining.length > 0;
  const VisibilityIcon = visibilityIcons[visibility];
  const showWordCount = !homeFeed || content.length > 0;
  const wordCount = (
    <p className="x-post-meta home-word-count" id={`${id}-words`} data-over-limit={overLimit || undefined}>
      {words}/{socialWordLimit} từ{overLimit && <span className={homeFeed ? "sr-only" : undefined}> · Nội dung vượt quá 500 từ.</span>}
    </p>
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || overLimit || lecture || upload.remaining.length) return;
    setValidation("");
    if (
      isVideo &&
      (!subjects.data?.some((item) => item.subject_id === Number(subject)) ||
        !media.some((item) => item.type === "VIDEO") ||
        !content.trim())
    ) {
      setValidation(
        "Video bài giảng cần môn học, nội dung giới thiệu và ít nhất một tệp video.",
      );
      return;
    }
    if (!content.trim() && !media.length) {
      setValidation("Hãy viết nội dung hoặc đính kèm một tệp trước khi đăng.");
      return;
    }
    save.mutate();
  }

  return (
    <form
      className="x-composer"
      data-expanded={homeFeed && (composerExpanded || !!content.trim() || !!media.length || pending || !!lecture || !!upload.remaining.length) || undefined}
      onSubmit={submit}
      aria-label={initial ? "Chỉnh sửa bài viết" : "Tạo bài viết"}
    >
      <Avatar name={profile.data?.full_name} url={profile.data?.avatar_url} />
      <div className="x-composer-body">
        {!homeFeed && <div className="x-composer-top">
          <SelectMenu
            variant="pill"
            ariaLabel="Quyền riêng tư"
            value={visibility}
            disabled={pending}
            onChange={(val) => setVisibility(val as typeof visibility)}
            options={Object.entries(visibilityLabels).map(([val, label]) => ({
              value: val,
              label,
            }))}
          />
        </div>}

        {!initial && lecturer && (
          <div className="x-composer-options">
            <div className="field">
              <span>Loại nội dung</span>
              <SelectMenu
                ariaLabel="Loại nội dung"
                value={postType}
                disabled={pending || !!lecture || !!upload.remaining.length}
                onChange={(val) => setPostType(val as typeof postType)}
                options={[
                  { value: "SOCIAL_POST", label: "Bài viết thảo luận" },
                  { value: "LEARNING_VIDEO", label: "Video bài giảng" },
                ]}
              />
            </div>
            {isVideo && (
              <div className="field">
                <span>Môn học của video</span>
                <SelectMenu
                  ariaLabel="Môn học của video"
                  value={subject}
                  disabled={pending || subjects.isPending || subjects.isError}
                  placeholder="Chọn môn học"
                  onChange={setSubject}
                  options={(subjects.data || []).map((item) => ({
                    value: String(item.subject_id),
                    label: `${item.code} · ${item.name}`,
                  }))}
                />
              </div>
            )}
          </div>
        )}

        {isVideo && subjects.isError && (
          <QueryError
            error={subjects.error}
            retry={() => void subjects.refetch()}
          />
        )}

        <label className="sr-only" htmlFor={id}>
          Nội dung bài viết
        </label>
        <textarea
          ref={composerText}
          onFocus={homeFeed ? () => setComposerExpanded(true) : undefined}
          id={id}
          aria-describedby={showWordCount ? `${id}-words` : undefined}
          aria-invalid={overLimit || undefined}
          rows={homeFeed ? 1 : initial ? 4 : 3}
          placeholder={homeFeed ? "Bạn muốn chia sẻ điều gì?" : "Bạn đang khám phá điều gì? Chia sẻ cùng mọi người nhé…"}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          disabled={pending}
        />

        {!homeFeed && wordCount}

        {media.length > 0 && (
          <ul className="x-attachment-list x-post-previews" aria-label="Tệp đính kèm">
            {media.map((item, index) => {
              const url = imageUrl(item.url);
              const name = item.name || `Tệp đính kèm ${index + 1}`;
              const isImage = item.type === "IMAGE" && !!url;
              const isVideoPreview = item.type === "VIDEO" && !!url;
              return (
                <li className="x-attachment-item x-post-preview" data-preview={isImage ? "image" : isVideoPreview ? "video" : "file"} key={`${item.key || item.url}-${index}`}>
                  {isImage ? (
                    <img src={url} alt={`Xem trước ${name}`} referrerPolicy="no-referrer" />
                  ) : isVideoPreview ? (
                    <video src={url} poster={imageUrl(item.thumbnail_url)} muted controls playsInline preload="metadata" aria-label={`Xem trước ${name}`} />
                  ) : (
                    <>
                      <FileText size={22} aria-hidden="true" />
                      <div className="x-post-preview-file">
                        <strong>{name}</strong>
                        <small>{url ? "Tệp đính kèm" : "Không có bản xem trước"}</small>
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    className="x-icon-btn x-post-preview-remove"
                    disabled={pending}
                    aria-label={`Gỡ tệp ${name}`}
                    onClick={() => removal.request({
                      title: "Gỡ tệp đính kèm?",
                      description: `“${name}” sẽ bị gỡ khỏi bản soạn.`,
                      confirmLabel: "Gỡ tệp",
                      onConfirm: () => setMedia(items => items.filter((_, position) => position !== index)),
                    })}
                  >
                    <X size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {validation && <ErrorNotice message={validation} />}

        {lecture && (
          <div className="invite-actions">
            <progress aria-label="Tiến độ tải video" value={progress} max={1} />
            {!publishVideo.isPending && !cancelUpload.isPending && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => publishVideo.mutate(lecture)}
              >
                Thử tải tiếp
              </button>
            )}
            <button
              type="button"
              className="button button-secondary"
              disabled={cancelUpload.isPending}
              onClick={() => {
                cancelUpload.reset();
                setCancelLecture(lecture.id);
              }}
            >
              Hủy tải video
            </button>
          </div>
        )}

        {publishVideo.isError && lecture && !cancelUpload.isPending && (
          <ErrorNotice message={errorMessage(publishVideo.error)} />
        )}
        {cancelUpload.isError && !cancelLecture && (
          <ErrorNotice message={errorMessage(cancelUpload.error)} />
        )}
        <AttachmentUpload label="Tiến độ tải tệp đính kèm" upload={upload} />
        {save.isError && <ErrorNotice message={errorMessage(save.error)} />}

        <div className="x-composer-toolbar">
          <div className="x-composer-tools">
            <input
              ref={fileInput}
              className="sr-only"
              tabIndex={homeFeed ? -1 : undefined}
              type="file"
              multiple={!isVideo}
              accept={isVideo ? "video/mp4,video/webm" : undefined}
              aria-label="Chọn tệp đính kèm"
              disabled={attachmentsDisabled}
              onChange={(event) => {
                const files = Array.from(event.target.files || []);
                event.target.value = "";
                if (!files.length) return;
                setValidation("");
                if (isVideo) {
                  try {
                    validateLectureFile(files[0]);
                  } catch (error) {
                    setValidation(errorMessage(error));
                    return;
                  }
                  const session = { id: crypto.randomUUID(), file: files[0] };
                  setProgress(0);
                  setLecture(session);
                  publishVideo.mutate(session);
                  return;
                }
                const selectedImages = files.filter((file) => file.type.startsWith("image/")).length;
                if (selectedImages && media.filter((item) => item.type === "IMAGE").length + selectedImages > postImageLimit) {
                  setValidation("Mỗi bài viết được đính kèm tối đa 4 ảnh.");
                  return;
                }
                void upload.upload(files);
              }}
            />
            {homeFeed ? (isVideo ? [lectureAttachmentAction] : attachmentActions).map(({ label, Icon, accept }) => (
              <Tooltip key={label} label={label}>
                <button type="button" className="x-tool-btn home-attachment-action" aria-label={label}
                  disabled={attachmentsDisabled}
                  onClick={() => {
                    if (!fileInput.current) return;
                    fileInput.current.accept = accept;
                    fileInput.current.click();
                  }}>
                  {(upload.pending && Icon === Paperclip) || (isVideo && publishVideo.isPending)
                    ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true" />
                    : <Icon size={20} aria-hidden="true" />}
                </button>
              </Tooltip>
            )) : <button
              type="button"
              className="x-tool-btn"
              disabled={attachmentsDisabled}
              onClick={() => fileInput.current?.click()}
            >
              {upload.pending ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <ImagePlus size={19} />
              )}
              <span>{upload.pending ? "Đang tải tệp…" : "Ảnh / Video / Tệp"}</span>
            </button>}
            {homeFeed && <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button type="button" className="home-privacy-trigger" aria-label={`Quyền riêng tư: ${visibilityLabels[visibility]}`} disabled={pending}>
                  <VisibilityIcon size={16} aria-hidden="true" />
                  <span>{visibilityLabels[visibility]}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content className="home-feed-menu" align="start" sideOffset={6} collisionPadding={12}>
                  <DropdownMenu.RadioGroup value={visibility} onValueChange={value => setVisibility(value as typeof visibility)}>
                    {(Object.keys(visibilityLabels) as Array<keyof typeof visibilityLabels>).map(value => {
                      const Icon = visibilityIcons[value];
                      return (
                        <DropdownMenu.RadioItem className="home-feed-menu-item" key={value} value={value}>
                          <Icon size={16} aria-hidden="true" />
                          <span>{visibilityLabels[value]}</span>
                          <DropdownMenu.ItemIndicator><Check size={16} aria-hidden="true" /></DropdownMenu.ItemIndicator>
                        </DropdownMenu.RadioItem>
                      );
                    })}
                  </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>}
          </div>

          <div className="inline-actions">
            {homeFeed && showWordCount && wordCount}
            {onCancel && (
              <button
                type="button"
                className="button button-secondary"
                disabled={pending}
                onClick={onCancel}
              >
                Hủy
              </button>
            )}
            <button
              className="button button-primary"
              type="submit"
              disabled={
                pending || overLimit || !!lecture || !!upload.remaining.length || (homeFeed && !content.trim() && !media.length) ||
                (isVideo && (subjects.isPending || subjects.isError))
              }
            >
              <Send size={15} />
              <span>
                {save.isPending
                  ? (homeFeed ? "Đang đăng…" : "Đang lưu…")
                  : initial
                    ? "Lưu bài viết"
                    : "Đăng bài"}
              </span>
            </button>
          </div>
        </div>
      </div>
      {removal.dialog}
      {dirty && <PostNavigationGuard saved={navigatingAfterSave} pending={save.isPending} />}
      {lecture && cancelLecture === lecture.id && <ConfirmDialog
        title="Hủy tải video bài giảng?"
        description="Tiến độ tải lên của video này sẽ mất. Nội dung bài viết vẫn ở trong bản soạn."
        confirmLabel="Hủy tải video"
        cancelLabel="Giữ phiên tải"
        pending={cancelUpload.isPending}
        error={cancelUpload.isError ? errorMessage(cancelUpload.error) : undefined}
        onClose={() => { cancelUpload.reset(); setCancelLecture(undefined); }}
        onConfirm={() => { controller.current?.abort(); cancelUpload.mutate(lecture.id); }}
      />}
    </form>
  );
}

export function PostNavigationGuard({ saved, pending = false }: { saved?: RefObject<boolean>; pending?: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !saved?.current && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (saved?.current) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [saved]);

  return blocker.state === "blocked" ? (
    <ConfirmDialog {...discardConfirmation} pending={pending} onClose={blocker.reset} onConfirm={blocker.proceed} />
  ) : null;
}
