import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag, ImagePlus, X } from "lucide-react";
import { ErrorNotice } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { useToast } from "../../components/ui/Toast";
import {
  api,
  ApiError,
  errorMessage,
  type ApiEnvelope,
  unwrap,
} from "../../lib/api";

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

async function uploadEvidence(file: File) {
  const body = new FormData();
  body.append("file", file);
  const evidence = unwrap(
    await api.post<ApiEnvelope<{ key?: string }>>("/report/evidence", body, {
      headers: { "Content-Type": undefined },
    }),
  );
  if (!evidence?.key)
    throw new ApiError("Máy chủ chưa trả về mã ảnh bằng chứng.");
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
}: {
  targetType: Target;
  targetId: number;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("SPAM");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState<File>();
  const [evidenceError, setEvidenceError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const staged = useRef<{ file: File; key: string; expiresAt: number }>(null);

  const report = useMutation({
    mutationFn: async (payload: Parameters<typeof createReport>[0]) => {
      if (!evidence) return createReport(payload);
      if (
        staged.current?.file !== evidence ||
        staged.current.expiresAt <= Date.now()
      ) {
        staged.current = {
          file: evidence,
          key: await uploadEvidence(evidence),
          expiresAt: Date.now() + 22 * 60 * 60 * 1000,
        };
      }
      return createReport(payload, staged.current.key);
    },
    onSuccess: () => {
      setOpen(false);
      setEvidence(undefined);
      staged.current = null;
      toast.success("Đã gửi báo cáo");
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (report.isPending) return;
    if (description.length > 500 || evidenceError) return;
    report.mutate({
      target_type: targetType,
      target_id: targetId,
      violation_type: reason,
      ...(description.trim() ? { description: description.trim() } : {}),
    });
  }

  return (
    <>
      <button
        type="button"
        className="x-action-btn"
        onClick={() => {
          report.reset();
          setEvidence(undefined);
          setEvidenceError("");
          staged.current = null;
          setOpen(true);
        }}
      >
        <Flag size={15} />
        <span>Báo cáo</span>
      </button>

      {open && (
        <Modal
          title="Báo cáo vi phạm"
          className="report-dialog"
          pending={report.isPending}
          onClose={() => setOpen(false)}
        >
          <p className="x-post-meta" style={{ marginBottom: 12 }}>
            Cho chúng tôi biết lý do bạn báo cáo nội dung này.
          </p>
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
                  rows={3}
                  value={description}
                  maxLength={500}
                  placeholder="Mô tả chi tiết (không bắt buộc)…"
                  onChange={(e) => setDescription(e.target.value)}
                />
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
                    const invalid =
                      file &&
                      (![
                        "image/png",
                        "image/jpeg",
                        "image/gif",
                        "image/webp",
                      ].includes(file.type) ||
                        file.size < 1 ||
                        file.size > 5 * 1024 * 1024);
                    setEvidence(invalid ? undefined : file);
                    setEvidenceError(
                      invalid
                        ? "Chọn ảnh PNG, JPEG, GIF hoặc WebP tối đa 5 MiB."
                        : "",
                    );
                    if (invalid) event.target.value = "";
                    staged.current = null;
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
                    <span>{evidence.name}</span>
                    <button
                      type="button"
                      className="x-icon-btn"
                      style={{ width: 22, height: 22 }}
                      aria-label={`Bỏ ảnh ${evidence.name}`}
                      onClick={() => {
                        setEvidence(undefined);
                        if (input.current) input.current.value = "";
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {evidenceError && <ErrorNotice message={evidenceError} />}
              {report.isError && (
                <ErrorNotice message={errorMessage(report.error)} />
              )}

              <div className="inline-actions" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={report.isPending}
                  onClick={() => setOpen(false)}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={report.isPending}
                >
                  {report.isPending ? "Đang gửi…" : "Gửi báo cáo"}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
