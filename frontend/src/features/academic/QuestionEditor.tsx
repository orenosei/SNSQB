import { useId, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/teaching/ui/checkbox";
import { Input } from "@/components/teaching/ui/input";
import { Tooltip } from "@/components/teaching/ui/tooltip";
import { ErrorNotice } from "../../components/Feedback";
import { useConfirmAction } from "../../components/ConfirmDialog";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { uploadMedia } from "../media/api";
import type { MySubmissionQuestionDto, QuestionOption } from "./types";

export interface QuestionDraft {
  question_id?: number;
  content: string;
  images: string;
  explanation: string;
  source: "LLM" | "HOMO_SAPIENS";
  confidence: string;
  options: QuestionOption[];
}
export const emptyQuestion = (): QuestionDraft => ({
  content: "",
  images: "",
  explanation: "",
  source: "HOMO_SAPIENS",
  confidence: "",
  options: [
    { key: "A", text: "", is_correct: false },
    { key: "B", text: "", is_correct: false },
  ],
});
export const toDraft = (question: MySubmissionQuestionDto): QuestionDraft => ({
  question_id: question.question_id,
  content: question.content || "",
  images: question.image_urls?.join("\n") || "",
  explanation: question.explanation || "",
  source: question.source || "HOMO_SAPIENS",
  confidence:
    question.confidence_score === undefined
      ? ""
      : String(question.confidence_score),
  options: question.options?.map((option) => ({ ...option })) || [],
});
export const imageLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
type QuestionIssue = {
  field: "content" | "options" | "confidence" | "images";
  message: string;
  option?: number;
  optionControl?: "key" | "text";
};

export function questionIssue(question: QuestionDraft): QuestionIssue | undefined {
  if (!question.content.trim())
    return { field: "content", message: "Vui lòng nhập nội dung câu hỏi." };
  if (!question.options.length)
    return { field: "options", message: "Mỗi câu hỏi cần ít nhất một phương án." };
  const incomplete = question.options.findIndex(option =>
    !option.key?.trim() || (!option.text?.trim() && !option.media_url),
  );
  if (incomplete >= 0)
    return {
      field: "options", option: incomplete, optionControl: question.options[incomplete].key?.trim() ? "text" : "key",
      message: "Mỗi phương án cần có khóa và nội dung chữ hoặc ảnh.",
    };
  const keys = question.options.map(option => option.key?.trim());
  const duplicate = keys.findIndex((key, index) => keys.indexOf(key) !== index);
  if (duplicate >= 0)
    return { field: "options", option: duplicate, optionControl: "key", message: "Khóa các phương án trong một câu hỏi phải khác nhau." };
  if (!question.options.some(option => option.is_correct))
    return { field: "options", message: "Hãy đánh dấu ít nhất một đáp án đúng." };
  if (question.confidence !== "" && (!Number.isFinite(Number(question.confidence)) ||
    Number(question.confidence) < 0 || Number(question.confidence) > 4))
    return { field: "confidence", message: "Mức tự tin phải nằm trong khoảng 0 đến 4." };

  for (const [option, value] of [
    ...imageLines(question.images).map(value => [undefined, value] as const),
    ...question.options.map((item, index) => [index, item.media_url] as const),
  ]) {
    if (!value) continue;
    let message: string;
    try {
      if (["http:", "https:"].includes(new URL(value).protocol)) continue;
      message = "Đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://.";
    } catch {
      message = "Đường dẫn ảnh không hợp lệ.";
    }
    return { field: "images", option, message };
  }
}

export function validateQuestion(question: QuestionDraft) {
  return questionIssue(question)?.message ?? "";
}

export function QuestionEditor({
  value,
  onChange,
  index = 0,
  disabled = false,
  compact = false,
  reviewLayout = false,
  onUploading,
}: {
  onUploading?: (pending: boolean) => void;
  value: QuestionDraft;
  onChange: (value: QuestionDraft) => void;
  index?: number;
  disabled?: boolean;
  compact?: boolean;
  reviewLayout?: boolean;
}) {
  const id = useId();
  const removal = useConfirmAction();
  const OptionInput = reviewLayout ? Input : "input";
  const [imageVisibility, setImageVisibility] = useState<Array<boolean | undefined>>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async ({ file }: { file: File; position?: number }) => {
      if (!file.type.startsWith("image/"))
        throw new Error("Chỉ chọn ảnh minh họa cho câu hỏi.");
      return uploadMedia(file, "QUESTION");
    },
    onMutate: () => onUploading?.(true),
    onSettled: () => onUploading?.(false),
    onSuccess: (media, { position }) => {
      if (!media.url) return;
      if (position !== undefined) optionChange(position, { media_url: media.url });
      else onChange({ ...value, images: [...imageLines(value.images), media.url].join("\n") });
    },
  });
  const pending = disabled || upload.isPending;
  function optionChange(position: number, patch: Partial<QuestionOption>) {
    onChange({
      ...value,
      options: value.options.map((option, item) =>
        item === position ? { ...option, ...patch } : option,
      ),
    });
  }
  return (
    <fieldset className="question-editor" disabled={pending}>
      <legend className={reviewLayout ? "sr-only" : undefined}>Câu hỏi {index + 1}</legend>
      <div className="field">
        <label htmlFor={`${id}-content`}>{reviewLayout ? "Nội dung câu hỏi" : `Nội dung câu hỏi ${index + 1}`}</label>
        <textarea
          id={`${id}-content`}
          aria-label={reviewLayout ? `Nội dung câu hỏi ${index + 1}` : undefined}
          rows={3}
          required
          value={value.content}
          onChange={(event) =>
            onChange({ ...value, content: event.target.value })
          }
          placeholder="Viết một câu hỏi rõ ràng, có ý nghĩa…"
        />
      </div>
      {reviewLayout && <h3>Phương án trả lời</h3>}
      <div className="option-editor-list">
        {value.options.map((option, position) => {
          const imageOpen = imageVisibility[position] ?? !!option.media_url;
          const imageId = `${id}-option-image-${position}`;
          const imageLabel = `${imageOpen ? "Ẩn ảnh" : option.media_url ? "Sửa ảnh" : "Thêm ảnh"} phương án ${position + 1}`;
          const deleteLabel = `Gỡ phương án ${position + 1} câu ${index + 1}`;
          const imageUrlField = (
              <label className="option-image-label">
                <span>Ảnh phương án {position + 1} (tùy chọn)</span>
                <OptionInput
                  id={reviewLayout ? imageId : undefined}
                  type="url"
                  placeholder="https://…"
                  value={option.media_url || ""}
                  onChange={event => optionChange(position, { media_url: event.target.value })}
                />
              </label>
          );
          const imageField = reviewLayout ? (
            <div className="moderation-option-image-field">
              {imageUrlField}
                <label className="button button-secondary moderation-option-upload">
                  <ImagePlus size={16} aria-hidden="true" />
                  <span>{upload.isPending && upload.variables?.position === position ? "Đang tải…" : "Tải ảnh"}</span>
                  <input type="file" accept="image/*" className="sr-only"
                    aria-label={`Tải ảnh phương án ${position + 1}`}
                    onChange={event => {
                      const file = event.target.files?.[0];
                      if (file) upload.mutate({ file, position });
                      event.target.value = "";
                    }}
                  />
                </label>
            </div>
          ) : imageUrlField;
          const removeButton = (
            <button type="button" className="icon-button" aria-label={deleteLabel}
              onClick={() => removal.request({
                title: `Gỡ phương án ${option.key || position + 1}?`,
                description: "Nội dung và ảnh của phương án này sẽ bị gỡ khỏi bản soạn.",
                confirmLabel: "Gỡ phương án",
                onConfirm: () => {
                  if (reviewLayout) {
                    setImageVisibility(previous => {
                      const next = [...previous];
                      next.splice(position, 1);
                      return next;
                    });
                  }
                  onChange({ ...value, options: value.options.filter((_, item) => item !== position) });
                },
              })}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          );
          return (
            <div className="option-editor" key={position}>
              <div className="option-editor-main">
                <label>
                  <span className="sr-only">
                    Khóa phương án {position + 1} câu {index + 1}
                  </span>
                  <OptionInput
                    className="option-key-input"
                    value={option.key || ""}
                    required
                    onChange={(event) =>
                      optionChange(position, { key: event.target.value })
                    }
                  />
                </label>
                <label className="option-text-label">
                  <span className="sr-only">
                    Nội dung phương án {position + 1} câu {index + 1}
                  </span>
                  <OptionInput
                    value={option.text || ""}
                    onChange={(event) =>
                      optionChange(position, { text: event.target.value })
                    }
                    placeholder="Nội dung phương án"
                  />
                </label>
                <label className="check-label option-correct-toggle">
                  {reviewLayout ? (
                    <Checkbox
                      aria-label={`Phương án ${option.key || position + 1} đúng`}
                      checked={!!option.is_correct}
                      disabled={pending}
                      onCheckedChange={checked => optionChange(position, { is_correct: checked === true })}
                    />
                  ) : (
                    <input type="checkbox" checked={!!option.is_correct}
                      onChange={event => optionChange(position, { is_correct: event.target.checked })} />
                  )}
                  <span>Đúng</span>
                </label>
                {reviewLayout && (
                  <Tooltip label={imageLabel}>
                    <button type="button" className="icon-button" aria-label={imageLabel}
                      aria-expanded={imageOpen} aria-controls={imageOpen ? imageId : undefined}
                      onClick={() => setImageVisibility(previous => {
                        const next = [...previous];
                        next[position] = !imageOpen;
                        return next;
                      })}>
                      <ImagePlus size={16} aria-hidden="true" />
                    </button>
                  </Tooltip>
                )}
                {reviewLayout ? <Tooltip label={deleteLabel}>{removeButton}</Tooltip> : removeButton}
              </div>
              {(!reviewLayout || imageOpen) && imageField}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="text-button add-option"
        onClick={() => {
          let position = value.options.length;
          let key = "";
          do {
            key =
              position < 26
                ? String.fromCharCode(65 + position)
                : String(position + 1);
            position++;
          } while (value.options.some((option) => option.key === key));
          onChange({
            ...value,
            options: [...value.options, { key, text: "", is_correct: false }],
          });
        }}
      >
        <Plus size={15} />
        Thêm phương án
      </button>
      <div className="field">
        <label htmlFor={`${id}-explanation`}>{reviewLayout ? "Lời giải" : `Giải thích câu ${index + 1}`}</label>
        <textarea
          id={`${id}-explanation`}
          rows={2}
          value={value.explanation}
          onChange={(event) =>
            onChange({ ...value, explanation: event.target.value })
          }
        />
      </div>
      {reviewLayout && upload.isError && <ErrorNotice message={errorMessage(upload.error)} />}
      {!compact && (
        <>
          <div className="academic-form-grid">
            <label>
              Nguồn câu {index + 1}
              <SelectMenu
                ariaLabel={`Nguồn câu ${index + 1}`}
                value={value.source}
                disabled={disabled}
                onChange={(source) =>
                  onChange({
                    ...value,
                    source: source as QuestionDraft["source"],
                  })
                }
                options={[
                  { value: "HOMO_SAPIENS", label: "Tự biên soạn" },
                  { value: "LLM", label: "Do AI/LLM tạo" },
                ]}
              />
            </label>
            <label>
              Mức tự tin câu {index + 1} (0–4)
              <input
                type="number"
                min={0}
                max={4}
                step="any"
                value={value.confidence}
                onChange={(event) =>
                  onChange({ ...value, confidence: event.target.value })
                }
              />
            </label>
          </div>
          <div className="field">
            <label htmlFor={`${id}-images`}>Ảnh minh họa câu {index + 1}</label>
            <textarea
              id={`${id}-images`}
              rows={2}
              value={value.images}
              onChange={(event) =>
                onChange({ ...value, images: event.target.value })
              }
              placeholder="Mỗi dòng một URL ảnh có sẵn"
            />
            <button
              type="button"
              className="button button-secondary upload-question"
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus size={16} />
              {upload.isPending ? "Đang tải ảnh…" : "Tải ảnh minh họa"}
            </button>
            <input
              ref={fileInput}
              className="sr-only"
              type="file"
              accept="image/*"
              aria-label={`Chọn ảnh câu ${index + 1}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload.mutate({ file });
                event.target.value = "";
              }}
            />
          </div>
          {upload.isError && (
            <ErrorNotice message={errorMessage(upload.error)} />
          )}
        </>
      )}
      {removal.dialog}
    </fieldset>
  );
}
