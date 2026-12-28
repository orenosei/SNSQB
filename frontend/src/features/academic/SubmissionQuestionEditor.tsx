import { useId, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Link2, Plus, Trash2, X } from "lucide-react";
import { imageUrl } from "../../components/Avatar";
import { useConfirmAction } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { Button } from "../../components/teaching/ui/button";
import { Checkbox } from "../../components/teaching/ui/checkbox";
import { Input } from "../../components/teaching/ui/input";
import { Tooltip } from "../../components/teaching/ui/tooltip";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { uploadMedia } from "../media/api";
import { imageLines, type QuestionDraft, type questionIssue } from "./QuestionEditor";
import type { QuestionOption } from "./types";

export function SubmissionQuestionEditor({ value, disabled, confidenceRequired, invalidConfidenceInput, issue, onChange, onConfidenceChange, onUploading }: {
  value: QuestionDraft;
  disabled: boolean;
  confidenceRequired: boolean;
  invalidConfidenceInput: boolean;
  issue?: ReturnType<typeof questionIssue>;
  onChange: (update: (draft: QuestionDraft) => QuestionDraft) => void;
  onConfidenceChange: (value: string, badInput: boolean) => void;
  onUploading: (pending: boolean) => void;
}) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [optionImage, setOptionImage] = useState<number>();
  const removal = useConfirmAction();
  const upload = useMutation({
    mutationFn: (file: File) => {
      if (!file.type.startsWith("image/")) throw new Error("Chỉ chọn ảnh minh họa cho câu hỏi.");
      return uploadMedia(file, "QUESTION");
    },
    onMutate: () => onUploading(true),
    onSettled: () => onUploading(false),
    onSuccess: ({ url }) => {
      if (url) onChange(draft => ({ ...draft, images: [...imageLines(draft.images), url].join("\n") }));
    },
  });
  const images = imageLines(value.images);
  const pending = disabled || upload.isPending;

  function updateOption(index: number, patch: Partial<QuestionOption>) {
    onChange(draft => ({ ...draft, options: draft.options.map((option, position) => position === index ? { ...option, ...patch } : option) }));
  }

  function addOption() {
    let position = value.options.length;
    let key: string;
    do {
      key = position < 26 ? String.fromCharCode(65 + position) : String(position + 1);
      position++;
    } while (value.options.some(option => option.key === key));
    onChange(draft => ({ ...draft, options: [...draft.options, { key, text: "", is_correct: false }] }));
  }

  function fieldError(field: NonNullable<typeof issue>["field"], option?: number) {
    return issue?.field === field && issue.option === option
      ? <p className="submission-editor-error" id={`${id}-${field}-${option ?? "field"}`} role="alert">{issue.message}</p> : null;
  }

  return (
    <fieldset className="submission-editor-fields" disabled={pending}>
      <legend className="sr-only">Nội dung và phương án</legend>
      <div className="field">
        <label htmlFor={`${id}-content`}>Nội dung câu hỏi <span aria-hidden="true">*</span></label>
        <textarea id={`${id}-content`} data-editor-field="content" rows={3} required
          className="submission-editor-statement" placeholder="Viết một câu hỏi rõ ràng, có ý nghĩa…"
          aria-invalid={issue?.field === "content" || undefined}
          aria-describedby={issue?.field === "content" ? `${id}-content-field` : undefined}
          value={value.content} onChange={event => {
            const content = event.target.value;
            onChange(draft => ({ ...draft, content }));
          }} />
        {fieldError("content")}
      </div>
      <div className="submission-editor-attachments">
        <Button type="button" variant="ghost" onClick={() => fileInput.current?.click()}>
          <ImagePlus size={16} aria-hidden="true" />{upload.isPending ? "Đang tải ảnh…" : "Tải ảnh minh họa"}
        </Button>
        <input ref={fileInput} hidden type="file" accept="image/*" aria-label="Chọn ảnh minh họa"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file && !pending) upload.mutate(file);
            event.target.value = "";
          }} />
        <details className="submission-image-links" open={issue?.field === "images" && issue.option === undefined ? true : undefined}>
          <summary><Link2 size={15} aria-hidden="true" /> Liên kết ảnh</summary>
          <label className="sr-only" htmlFor={`${id}-images`}>Liên kết ảnh minh họa</label>
          <textarea id={`${id}-images`} data-editor-field="images" rows={2} value={value.images}
            placeholder="Mỗi dòng một liên kết ảnh"
            aria-invalid={issue?.field === "images" && issue.option === undefined || undefined}
            onChange={event => {
              const images = event.target.value;
              onChange(draft => ({ ...draft, images }));
            }} />
        </details>
        {fieldError("images")}
        {upload.isError && <ErrorNotice message={errorMessage(upload.error)} />}
        {images.length > 0 && <div className="submission-image-previews">
          {images.map((url, index) => (
            <div key={`${url}-${index}`}>
              <ImagePreview url={url} label={`Ảnh minh họa ${index + 1}`} />
              <Tooltip label={`Gỡ ảnh ${index + 1}`}>
                <Button type="button" variant="ghost" aria-label={`Gỡ ảnh ${index + 1}`}
                  onClick={() => removal.request({
                    title: `Gỡ ảnh minh họa ${index + 1}?`,
                    description: "Ảnh này sẽ bị gỡ khỏi bản soạn câu hỏi.",
                    confirmLabel: "Gỡ ảnh",
                    onConfirm: () => onChange(draft => ({ ...draft, images: imageLines(draft.images).filter((_, position) => position !== index).join("\n") })),
                  })}>
                  <X size={15} aria-hidden="true" />
                </Button>
              </Tooltip>
            </div>
          ))}
        </div>}
      </div>
      <section className="submission-editor-answer-section" aria-labelledby={`${id}-answers`}>
        <h3 id={`${id}-answers`} data-editor-field="options" tabIndex={-1}>Phương án trả lời</h3>
        <p className="learning-list-meta">Đánh dấu một hoặc nhiều đáp án đúng theo đề xuất của bạn.</p>
        {fieldError("options")}
        <div className="submission-editor-options">
          {value.options.map((option, index) => {
            const key = option.key || index + 1;
            const mediaId = `${id}-option-image-${index}`;
            const flagged = issue?.option === index && issue.field === "options";
            const badImage = issue?.option === index && issue.field === "images";
            const imageOpen = optionImage === index || badImage;
            return (
              <div className="submission-editor-option" key={index} data-correct={option.is_correct || undefined}>
                <div className="submission-editor-option-row">
                  <Input className="submission-option-key" required value={option.key || ""}
                    aria-label={`Khóa phương án ${index + 1}`} aria-invalid={flagged && issue.optionControl === "key" || undefined}
                    aria-describedby={flagged && issue.optionControl === "key" ? `${id}-options-${index}` : undefined}
                    data-editor-field={`options-key-${index}`}
                    onChange={event => updateOption(index, { key: event.target.value })} />
                  <textarea rows={1} value={option.text || ""} aria-label={`Nội dung phương án ${index + 1}`}
                    placeholder="Nội dung phương án" data-editor-field={`options-text-${index}`}
                    aria-invalid={flagged && issue.optionControl === "text" || undefined}
                    aria-describedby={flagged && issue.optionControl === "text" ? `${id}-options-${index}` : undefined}
                    onChange={event => updateOption(index, { text: event.target.value })} />
                  <label className="submission-correct-control">
                    <Checkbox aria-label={`Phương án ${key} đúng`} checked={!!option.is_correct}
                      disabled={pending} onCheckedChange={checked => updateOption(index, { is_correct: checked === true })} />
                    <span>Đúng</span>
                  </label>
                  <Tooltip label={option.media_url ? "Sửa ảnh phương án" : "Thêm ảnh phương án"}>
                    <Button type="button" variant="ghost" aria-label={`Ảnh phương án ${key}`}
                      aria-expanded={imageOpen} aria-controls={mediaId}
                      onClick={() => setOptionImage(current => current === index ? undefined : index)}>
                      <ImagePlus size={17} aria-hidden="true" />
                    </Button>
                  </Tooltip>
                  <Tooltip label={`Gỡ phương án ${key}`}>
                    <Button type="button" variant="ghost" className="submission-editor-destructive"
                      aria-label={`Gỡ phương án ${key}`}
                      onClick={() => removal.request({
                        title: `Gỡ phương án ${key}?`,
                        description: "Nội dung và ảnh của phương án này sẽ bị gỡ khỏi bản soạn.",
                        confirmLabel: "Gỡ phương án",
                        onConfirm: () => {
                          setOptionImage(undefined);
                          onChange(draft => ({ ...draft, options: draft.options.filter((_, position) => position !== index) }));
                        },
                      })}>
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </Tooltip>
                </div>
                <div id={mediaId} className="submission-option-image" hidden={!imageOpen}>
                  <Input type="url" placeholder="https://…" value={option.media_url || ""}
                    aria-label={`Liên kết ảnh phương án ${key}`} data-editor-field={`images-${index}`}
                    aria-invalid={badImage || undefined}
                    onChange={event => updateOption(index, { media_url: event.target.value })} />
                </div>
                {fieldError("options", index)}
                {fieldError("images", index)}
                {option.media_url && <div className="submission-image-previews">
                  <div>
                    <ImagePreview url={option.media_url} label={`Ảnh phương án ${key}`} />
                    <Tooltip label={`Gỡ ảnh phương án ${key}`}>
                      <Button type="button" variant="ghost" aria-label={`Gỡ ảnh phương án ${key}`}
                        onClick={() => removal.request({
                          title: `Gỡ ảnh phương án ${key}?`,
                          description: "Ảnh sẽ bị gỡ khỏi phương án. Nội dung phương án vẫn được giữ.",
                          confirmLabel: "Gỡ ảnh",
                          onConfirm: () => updateOption(index, { media_url: "" }),
                        })}>
                        <X size={15} aria-hidden="true" />
                      </Button>
                    </Tooltip>
                  </div>
                </div>}
              </div>
            );
          })}
        </div>
        <Button type="button" variant="ghost" className="submission-editor-add-option" onClick={addOption}>
          <Plus size={16} aria-hidden="true" /> Thêm phương án
        </Button>
      </section>
      <div className="field">
        <label htmlFor={`${id}-explanation`}>Giải thích đáp án <small>Tùy chọn</small></label>
        <textarea id={`${id}-explanation`} value={value.explanation} rows={2}
          placeholder="Giải thích vì sao đáp án được chọn là đúng"
          onChange={event => {
            const explanation = event.target.value;
            onChange(draft => ({ ...draft, explanation }));
          }} />
      </div>
      <div className="submission-editor-grid">
        <div className="field">
          <span>Nguồn câu hỏi</span>
          <SelectMenu ariaLabel="Nguồn câu hỏi" variant="compact" disabled={pending} value={value.source}
            options={[{ value: "HOMO_SAPIENS", label: "Tự biên soạn" }, { value: "LLM", label: "Do AI tạo" }]}
            onChange={source => onChange(draft => ({ ...draft, source: source as QuestionDraft["source"] }))} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-confidence`}>Mức tự tin {confidenceRequired ? <span aria-hidden="true">*</span> : <small>Tùy chọn</small>}</label>
          <div className="submission-confidence">
            <Input id={`${id}-confidence`} data-editor-field="confidence" type="number" min={0} max={4} step="any"
              required={confidenceRequired} value={value.confidence} placeholder="0–4"
              aria-invalid={invalidConfidenceInput || issue?.field === "confidence" || undefined}
              aria-describedby={issue?.field === "confidence" ? `${id}-confidence-field` : undefined}
              onChange={event => onConfidenceChange(event.target.value, event.target.validity.badInput)} />
            <span aria-hidden="true">/ 4</span>
          </div>
          {fieldError("confidence")}
        </div>
      </div>
      {removal.dialog}
    </fieldset>
  );
}

function ImagePreview({ url, label }: { url: string; label: string }) {
  const src = imageUrl(url);
  return src
    ? <a href={src} target="_blank" rel="noopener noreferrer" aria-label={`Xem ${label.toLowerCase()}`}><img src={src} alt={label} loading="lazy" /></a>
    : <span className="submission-editor-error">Liên kết ảnh không hợp lệ</span>;
}
