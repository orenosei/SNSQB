import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading, ErrorNotice } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { errorMessage } from "../../lib/api";
import type { Report, ReviewErrorRequest } from "../../lib/contracts/v2";
import { validId } from "../../lib/cursor";
import { getErrorReportDetail, getPendingErrorReports, reviewErrorReport } from "./api";
import { QuestionContent } from "./components";

const reportsKey = ["academic", "error-reports"] as const;
const statuses = { PENDING: "Chờ duyệt", CONFIRMED: "Đã xác nhận", REJECTED: "Đã bác bỏ" };

function ReportDecision({ report, disabled, submit }: {
  report: Report;
  disabled: boolean;
  submit: (decision: ReviewErrorRequest) => void;
}) {
  const [notes, setNotes] = useState("");
  const key = report.report_key;
  return (
    <article className="surface rewards-panel">
      <strong>{report.description || "Phiếu báo lỗi"}</strong>
      <p>{report.status ? statuses[report.status] : "Chưa rõ trạng thái"}</p>
      {report.review_note && <p>{report.review_note}</p>}
      {key && key.length <= 100 && report.status === "PENDING" && (
        <fieldset className="rewards-form" disabled={disabled}>
          <label>Ghi chú (tùy chọn)
            <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} />
          </label>
          <div className="invite-actions">
            {[true, false].map(confirmed => (
              <button key={String(confirmed)} className="button button-secondary" onClick={() =>
                submit({ report_key: key, confirmed, notes: notes.trim() })}>
                {confirmed ? "Xác nhận có lỗi" : "Bác báo lỗi"}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </article>
  );
}

export function ErrorReportReview({ questionId, initiallyOpen = false }: { questionId: number; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: [...reportsKey, questionId],
    enabled: open,
    retry: false,
    queryFn: ({ signal }) => getErrorReportDetail(questionId, signal),
  });
  const review = useMutation({
    mutationFn: (decision: ReviewErrorRequest) => reviewErrorReport(questionId, decision),
    retry: false,
    onSettled: async () => {
      await Promise.all([reportsKey, ["academic", "practice"], ["academic", "ratings", questionId],
        ["academic", "stats", questionId], ["academic", "search"], ["search"], ["profile", "me"]
      ].map(queryKey => client.invalidateQueries({ queryKey })));
    },
  });
  return (
    <section aria-label="Xét phiếu báo lỗi">
      <button className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>Phiếu báo lỗi</button>
      {open && <>
        {review.error && <ErrorNotice message={errorMessage(review.error)} />}
        {review.isSuccess && <p role="status">Đã ghi nhận kết quả xem xét báo lỗi.</p>}
        {detail.error ? <QueryError error={detail.error} retry={() => void detail.refetch()} /> :
          detail.isPending ? <Loading label="Đang tải phiếu…" /> : <>
            <QuestionContent content={detail.data.content} images={detail.data.image_urls} options={detail.data.options} reveal />
            {detail.data.explanation && <p>{detail.data.explanation}</p>}
            {detail.data.confirmed_error && <p>Đã thu hồi do sai sót</p>}
            {!detail.data.reports?.length && <p>Chưa có phiếu báo lỗi.</p>}
            {detail.data.reports?.map((report, index) =>
              <ReportDecision key={report.report_key ?? index} report={report}
                disabled={review.isPending || detail.isFetching || (
                  axios.isAxiosError(review.error) && review.error.response?.status === 403 &&
                  review.variables?.report_key === report.report_key
                )} submit={decision => review.mutate(decision)} />)}
          </>}
      </>}
    </section>
  );
}

export function PendingErrorReports() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [question, setQuestion] = useState<number>();
  const groups = useQuery({
    queryKey: [...reportsKey, "pending", page],
    enabled: open,
    retry: false,
    queryFn: ({ signal }) => getPendingErrorReports(page, signal),
  });
  return <section className="surface rewards-panel">
    <button className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>Báo lỗi chờ duyệt</button>
    {open && <>
      {groups.error ? <QueryError error={groups.error} retry={() => void groups.refetch()} /> :
        groups.isPending ? <Loading label="Đang tải câu hỏi…" /> : <>
          {!groups.data.items?.length && <p>Chưa có câu hỏi chờ xét phiếu.</p>}
          {groups.data.items?.map(group => validId(group.question_id) &&
            <button key={group.question_id} className="text-button" onClick={() => setQuestion(group.question_id)}>
              {group.content || `Câu hỏi #${group.question_id}`}
            </button>)}
          {(page > 0 || groups.data.has_more) && <div className="invite-actions">
            <button disabled={!page} onClick={() => { setQuestion(undefined); setPage(page - 1); }}>Trang trước</button>
            <button disabled={!groups.data.has_more} onClick={() => { setQuestion(undefined); setPage(page + 1); }}>Trang sau</button>
          </div>}
        </>}
      {question && <ErrorReportReview key={question} questionId={question} initiallyOpen />}
    </>}
  </section>;
}
