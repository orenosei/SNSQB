import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, LoaderCircle, Send, X } from "lucide-react";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ErrorNotice } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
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

export function PostForm({
  initial,
  onSaved,
  onCancel,
  defaultType = "SOCIAL_POST",
}: {
  initial?: PostResponseDto;
  onSaved?: (id?: number) => void;
  onCancel?: () => void;
  defaultType?: "SOCIAL_POST" | "LEARNING_VIDEO";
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
  const [validation, setValidation] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [lecture, setLecture] = useState<{ id: string; file: File }>();
  const [progress, setProgress] = useState(0);
  const controller = useRef<AbortController>(null);
  const startedUpload = useRef<string | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);

  const cancelUpload = useMutation({
    mutationFn: cancelLectureUpload,
    onSuccess: () => {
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
      onSaved?.(post?.post_id ?? initial?.post_id);
    },
  });

  const pending =
    upload.pending ||
    save.isPending ||
    publishVideo.isPending ||
    cancelUpload.isPending;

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
      onSubmit={submit}
      aria-label={initial ? "Chỉnh sửa bài viết" : "Tạo bài viết"}
    >
      <Avatar name={profile.data?.full_name} url={profile.data?.avatar_url} />
      <div className="x-composer-body">
        <div className="x-composer-top">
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
        </div>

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
          id={id}
          aria-describedby={`${id}-words`}
          aria-invalid={overLimit || undefined}
          rows={initial ? 4 : 3}
          placeholder="Bạn đang khám phá điều gì? Chia sẻ cùng mọi người nhé…"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          disabled={pending}
        />

        <p className="x-post-meta" id={`${id}-words`}>
          {words}/{socialWordLimit} từ{overLimit && " · Nội dung vượt quá 500 từ."}
        </p>

        {media.length > 0 && (
          <ul className="x-attachment-list">
            {media.map((item, index) => (
              <li className="x-attachment-item" key={`${item.key || item.url}-${index}`}>
                {item.type === "IMAGE" && imageUrl(item.url) && (
                  <img
                    src={imageUrl(item.url)}
                    alt={`Xem trước ${item.name || "ảnh đính kèm"}`}
                  />
                )}
                {item.type === "VIDEO" && imageUrl(item.url) && (
                  <video src={imageUrl(item.url)} muted controls preload="metadata" aria-label="Xem trước video đính kèm" />
                )}
                <span className="x-attachment-name">
                  {item.name || `Tệp đính kèm ${index + 1}`}
                </span>
                <span className="x-post-meta">{item.type}</span>
                <button
                  type="button"
                  className="x-icon-btn"
                  disabled={pending}
                  aria-label={`Gỡ tệp ${item.name || index + 1}`}
                  onClick={() =>
                    setMedia((items) =>
                      items.filter((_, position) => position !== index),
                    )
                  }
                >
                  <X size={16} />
                </button>
              </li>
            ))}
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
                controller.current?.abort();
                cancelUpload.mutate(lecture.id);
              }}
            >
              Hủy tải video
            </button>
          </div>
        )}

        {publishVideo.isError && lecture && !cancelUpload.isPending && (
          <ErrorNotice message={errorMessage(publishVideo.error)} />
        )}
        {cancelUpload.isError && (
          <ErrorNotice message={errorMessage(cancelUpload.error)} />
        )}
        <AttachmentUpload label="Tiến độ tải tệp đính kèm" upload={upload} />
        {save.isError && <ErrorNotice message={errorMessage(save.error)} />}

        <div className="x-composer-toolbar">
          <div className="x-composer-tools">
            <input
              ref={fileInput}
              className="sr-only"
              type="file"
              multiple={!isVideo}
              accept={isVideo ? "video/mp4,video/webm" : undefined}
              aria-label="Chọn tệp đính kèm"
              disabled={pending || !!lecture || upload.remaining.length > 0}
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
            <button
              type="button"
              className="x-tool-btn"
              disabled={pending || !!lecture || upload.remaining.length > 0}
              onClick={() => fileInput.current?.click()}
            >
              {upload.pending ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <ImagePlus size={19} />
              )}
              <span>{upload.pending ? "Đang tải tệp…" : "Ảnh / Video / Tệp"}</span>
            </button>
          </div>

          <div className="inline-actions">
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
                pending || overLimit || !!lecture || !!upload.remaining.length || (isVideo && (subjects.isPending || subjects.isError))
              }
            >
              <Send size={15} />
              <span>
                {save.isPending
                  ? "Đang lưu…"
                  : initial
                    ? "Lưu bài viết"
                    : "Đăng bài"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
