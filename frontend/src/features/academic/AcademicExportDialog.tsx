import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/teaching/ui/button";
import { Checkbox } from "@/components/teaching/ui/checkbox";
import { TeachingDialog } from "@/components/teaching/ui/dialog";
import { imageUrl } from "../../components/Avatar";
import { ErrorNotice } from "../../components/Feedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { exportExam, exportQuestionBank } from "./api";
import "../../styles/exams.css";

type ExportTarget =
  | { examId: number; fixedSubject?: never }
  | { examId?: never; fixedSubject: { id: number; label: string } };

export function AcademicExportDialog({ fixedSubject, examId, onClose }: ExportTarget & { onClose: () => void }) {
  const answersId = useId();
  const [format, setFormat] = useState<"pdf" | "xlsx">("pdf");
  const [answers, setAnswers] = useState(false);
  const [downloadState, setDownloadState] = useState<"started" | "manual">();
  const [expired, setExpired] = useState(false);
  const canExport = validId(fixedSubject?.id ?? examId);
  const mutation = useMutation({
    mutationFn: () => fixedSubject
      ? exportQuestionBank(fixedSubject.id, format, answers)
      : exportExam(examId, format, answers),
    onSuccess: async result => {
      const source = imageUrl(result?.download_url);
      if (!examId || !source || Date.parse(result?.expires_at || "") <= Date.now()) return;
      try {
        const response = await fetch(source);
        if (!response.ok) throw new Error("Download failed");
        const file = await response.blob();
        if (!file.size) throw new Error("Empty file");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = `de-thi-${examId}.${format}`;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        setDownloadState("started");
      } catch {
        setDownloadState("manual");
      }
    },
  });
  const url = imageUrl(mutation.data?.download_url);
  const expiresAt = Date.parse(mutation.data?.expires_at || "");
  const linkExpired = expired || expiresAt <= Date.now();
  return (
    <TeachingDialog title={fixedSubject ? "Xuất tài liệu theo môn" : "Xuất đề thi"}
      className="exam-ui exam-dialog" pending={mutation.isPending} onClose={onClose}>
      <form className="exam-dialog-form" onSubmit={event => {
        event.preventDefault();
        if (mutation.isPending || !canExport) return;
        setDownloadState(undefined);
        setExpired(false);
        mutation.mutate();
      }}>
        <div className="exam-dialog-scroll exam-export-fields">
          {fixedSubject && <p className="exam-meta">{fixedSubject.label}</p>}
          <div className="exam-field">
            <label htmlFor="exam-export-format">Định dạng</label>
            <SelectMenu id="exam-export-format" ariaLabel="Định dạng" variant="compact"
              value={format} disabled={mutation.isPending}
              onChange={value => { setFormat(value as typeof format); mutation.reset(); }}
              options={[{ value: "pdf", label: "PDF" }, { value: "xlsx", label: "Excel (.xlsx)" }]} />
          </div>
          <label htmlFor={answersId} className="exam-check">
            <Checkbox id={answersId} checked={answers} disabled={mutation.isPending}
              onCheckedChange={value => { setAnswers(value === true); mutation.reset(); }} />
            {examId ? "Kèm đáp án" : "Kèm đáp án và lời giải"}
          </label>
          {mutation.isError && <ErrorNotice message={errorMessage(mutation.error)} />}
          {mutation.isSuccess && (linkExpired ? (
            <ErrorNotice message="Liên kết đã hết hạn. Tạo tệp mới để tải về." />
          ) : url ? (
            <div className="exam-download" role="status">
              {downloadState === "started" && <strong>Đã bắt đầu tải tệp {format.toUpperCase()}.</strong>}
              {downloadState === "manual" && <p>Trình duyệt chưa tải tự động. Bạn có thể tải trực tiếp bên dưới.</p>}
              <a className="text-button" href={url} target="_blank" rel="noopener noreferrer" onClick={event => {
                if (expiresAt <= Date.now()) {
                  event.preventDefault();
                  setExpired(true);
                }
              }}>
                <Download size={16} aria-hidden="true" /> Tải tệp {format.toUpperCase()}
              </a>
              <p className="exam-meta">
                {[
                  mutation.data?.questions_count != null && `${mutation.data.questions_count} câu`,
                  mutation.data?.file_size_mb != null && `${mutation.data.file_size_mb} MB`,
                  mutation.data?.expires_at && `Hết hạn: ${formatTime(mutation.data.expires_at)}`,
                ].filter(Boolean).join(" · ")}
              </p>
            </div>
          ) : <ErrorNotice message="Máy chủ chưa trả về liên kết tải tệp hợp lệ." />)}
        </div>
        <div className="exam-form-footer">
          <Button type="button" disabled={mutation.isPending} onClick={onClose}>Đóng</Button>
          <Button type="submit" variant="primary" disabled={mutation.isPending || !canExport}>
            <Download size={16} aria-hidden="true" /> {mutation.isPending ? "Đang xuất…" : examId ? "Tải xuống" : "Tạo tệp tải về"}
          </Button>
        </div>
      </form>
    </TeachingDialog>
  );
}
