import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag, ImagePlus, X } from "lucide-react";
import { ErrorNotice } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { useToast } from "../../components/ui/Toast";
import {
  api,
  ApiError,
  errorMessage,
  type ApiEnvelope,
  unwrap,
} from "../../lib/api";

import { validateImage } from "../media/validation";

type Target = "POST" | "USER" | "COMMENT";
type Reason = "HARASSMENT" | "HATE_STATEMENT" | "SPAM" | "OTHER";

async function createReport(
  payload: {
    target_type: Target;
    target_id: number;
    violation_type: Reason;
    description?: string;
  },
  evidenceKey?: string,
) {
  return unwrap(
    await api.post<ApiEnvelope<{ report_id?: number }>>("/report", {
      ...payload,
      ...(evidenceKey ? { evidence_keys: [evidenceKey] } : {}),
    }),
  );
}

async function uploadEvidence(file: File, signal: AbortSignal, setProgress: (value?: number) => void) {
  const body = new FormData();
  body.append("file", file);
  const evidence = unwrap(
    await api.post<ApiEnvelope<{ key?: string }>>("/report/evidence", body, {
      headers: { "Content-Type": undefined },
      signal,
      onUploadProgress: ({ progress }) => setProgress(progress),
    }),
  );
  if (!evidence?.key?.trim() || evidence.key.length > 160)
    throw new ApiError("Chưa thể đính kèm ảnh bằng chứng. Hãy thử tải ảnh lại.");
  return evidence.key;
}

const reasonOptions: Array<{ value: Reason; label: string }> = [
  { value: "SPAM", label: "Nội dung rác" },
  { value: "HARASSMENT", label: "Quấy rối" },
  { value: "HATE_STATEMENT", label: "Phát ngôn thù ghét" },
  { value: "OTHER", label: "Khác" },
];

export function ReportButton({
  targetType,
  targetId,
  iconOnly = false,
  renderTrigger,
}: {
  targetType: Target;
  targetId: number;
  iconOnly?: boolean;
  renderTrigger?: (open: () => void) => ReactNode;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("SPAM");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState<File>();
  const [evidenceError, setEvidenceError] = useState("");
  const [progress, setProgress] = useState<number>();
  const [preview, setPreview] = useState("");
  const validationId = useRef(0);
  const evidenceUpload = useRef<AbortController>(null);
  const [checkingEvidence, setCheckingEvidence] = useState(false);
  const removal = useConfirmAction();
  const discard = useDiscardConfirmation(reason !== "SPAM" || !!description.trim() || !!evidence || checkingEvidence, () => {
    ++validationId.current;
    setCheckingEvidence(false);
    setEvidence(undefined);
    setDescription("");
    setReason("SPAM");
    setOpen(false);
  });
  const input = useRef<HTMLInputElement>(null);
  const staged = useRef<{ file: File; key: string; expiresAt: number }>(null);

  useEffect(() => {
    if (!evidence) return;
    const url = URL.createObjectURL(evidence);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [evidence]);
  useEffect(() => () => evidenceUpload.current?.abort(), []);

  async function selectEvidence(file: File) {
    const id = ++validationId.current;
    setCheckingEvidence(true);
    setEvidenceError("");
    try {
      await validateImage(file, true);
      if (validationId.current === id) {
        setEvidence(file);
        staged.current = null;
      }
    } catch (error) {
      if (validationId.current === id) setEvidenceError(errorMessage(error));
    } finally {
      if (validationId.current === id) setCheckingEvidence(false);
    }
  }

  const report = useMutation({
    mutationFn: async (payload: Parameters<typeof createReport>[0]) => {
      if (!evidence) return createReport(payload);
      if (
        staged.current?.file !== evidence ||
        staged.current.expiresAt <= Date.now()
      ) {
        const abort = new AbortController();
        evidenceUpload.current = abort;
        setProgress(0);
        try {
          const key = await uploadEvidence(evidence, abort.signal, setProgress);
          abort.signal.throwIfAborted();
          staged.current = {
            file: evidence,
            key,
            expiresAt: Date.now() + 22 * 60 * 60 * 1000,
          };
        } finally {
          evidenceUpload.current = null;
          setProgress(undefined);
        }
      }
      return createReport(payload, staged.current.key);
    },
    onSuccess: () => {
      removal.request(undefined);
      setOpen(false);
      setEvidence(undefined);
      setDescription("");
      setReason("SPAM");
      staged.current = null;
      toast.success("Đã gửi báo cáo");
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (report.isPending || checkingEvidence) return;
    if (description.length > 500 || evidenceError) return;
    report.mutate({
      target_type: targetType,
      target_id: targetId,
      violation_type: reason,
      ...(description.trim() ? { description: description.trim() } : {}),
    });
  }

  function openReport() {
    report.reset();
    setEvidence(undefined);
    ++validationId.current;
    setCheckingEvidence(false);
    setEvidenceError("");
    staged.current = null;
    setOpen(true);
  }

  return (
    <>
      {renderTrigger ? renderTrigger(openReport) : (
        <button type="button" className="x-action-btn" aria-label={iconOnly ? "Báo cáo" : undefined} onClick={openReport}>
          <Flag size={17} aria-hidden="true" />
          {!iconOnly && <span>Báo cáo</span>}
        </button>
      )}

      {open && (
        <Modal
          title="Báo cáo vi phạm"
          className="report-dialog"
          pending={report.isPending}
          onClose={discard.close}
        >
          <form onSubmit={submit} className="x-modal-stack">
            <fieldset
              disabled={report.isPending}
              className="x-modal-stack"
              style={{ border: "none", padding: 0, margin: 0 }}
            >
              <div className="x-form-field">
                <label htmlFor="report-reason">Lý do</label>
                <SelectMenu
                  id="report-reason"
                  ariaLabel="Lý do"
                  value={reason}
                  onChange={(val) => setReason(val as Reason)}
                  options={reasonOptions}
                />
              </div>

              <div className="x-form-field">
                <label htmlFor="report-desc">Mô tả thêm</label>
                <textarea
                  id="report-desc"
                  aria-describedby="report-desc-count"
                  rows={3}
                  value={description}
                  maxLength={500}
                  placeholder="Mô tả chi tiết (không bắt buộc)…"
                  onChange={(e) => setDescription(e.target.value)}
                />
                <span className="x-post-meta" id="report-desc-count">{description.length}/500 ký tự</span>
              </div>

              <div className="x-form-field">
                <span style={{ fontSize: 14, fontWeight: 700 }}>
                  Ảnh bằng chứng (tùy chọn, tối đa 5 MiB)
                </span>
                <input
                  ref={input}
                  type="file"
                  className="sr-only"
                  aria-label="Ảnh bằng chứng"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void selectEvidence(file);
                  }}
                />
                {!evidence ? (
                  <button
                    type="button"
                    className="button button-secondary"
                    style={{ alignSelf: "flex-start" }}
                    onClick={() => input.current?.click()}
                  >
                    <ImagePlus size={16} />
                    <span>Chọn ảnh bằng chứng</span>
                  </button>
                ) : (
                  <div className="x-chat-attach-chip">
                    <img className="x-report-evidence-preview" src={preview || undefined} alt="Xem trước ảnh bằng chứng" />
                    <span>{evidence.name}</span>
                    <button
                      type="button"
                      className="x-icon-btn"
                      style={{ width: 22, height: 22 }}
                      aria-label={`Bỏ ảnh ${evidence.name}`}
                      onClick={() => removal.request({
                        title: "Bỏ ảnh bằng chứng?",
                        description: "Ảnh này sẽ không được gửi cùng báo cáo.",
                        confirmLabel: "Bỏ ảnh",
                        onConfirm: () => {
                          setEvidence(undefined);
                          setEvidenceError("");
                          staged.current = null;
                          if (input.current) input.current.value = "";
                        },
                      })}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {evidenceError && (
                <div className="x-upload-status">
                  <ErrorNotice message={evidenceError} />
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setEvidenceError("")}
                  >
                    Bỏ tệp không hợp lệ
                  </button>
                </div>
              )}
              {report.isError && (
                <ErrorNotice message={errorMessage(report.error)} />
              )}

              <div className="inline-actions" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={report.isPending}
                  onClick={discard.close}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={report.isPending || checkingEvidence || !!evidenceError}
                >
                  {report.isPending ? "Đang gửi…" : "Gửi báo cáo"}
                </button>
              </div>
            </fieldset>
            {report.isPending && evidenceUpload.current && (
              <div className="x-upload-status">
                <progress aria-label="Tiến độ tải ảnh bằng chứng" value={progress} max={1} />
                <button type="button" className="button button-secondary" onClick={() => {
                  const upload = evidenceUpload.current;
                  removal.request({
                    title: "Hủy tải ảnh bằng chứng?",
                    description: "Tiến độ tải ảnh sẽ mất. Nếu ảnh chưa tải xong, báo cáo sẽ chưa được gửi.",
                    confirmLabel: "Hủy tải ảnh",
                    cancelLabel: "Tiếp tục tải",
                    onConfirm: () => { if (evidenceUpload.current === upload) upload?.abort(); },
                  });
                }}>
                  Hủy tải ảnh bằng chứng
                </button>
              </div>
            )}
            {discard.dialog}
            {removal.dialog}
          </form>
        </Modal>
      )}
    </>
  );
}
