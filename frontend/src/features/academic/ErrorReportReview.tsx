import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loading, ErrorNotice } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { SearchForm } from "../../components/SearchForm";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import type { Report, ReviewErrorRequest } from "../../lib/contracts/v2";
import { formatTime, routeId, validId } from "../../lib/cursor";
import {
  errorReportsKey, getErrorReportCounts, getErrorReportDetail, getErrorReportGroups,
  getMyErrorReports, refreshQuestionViews, reviewErrorReport,
  type ErrorReportFilters,
} from "./api";
import { useAssignedClasses } from "../course-classes/api";
import { QuestionContent } from "./components";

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
    queryKey: [...errorReportsKey, questionId],
    enabled: open,
    retry: false,
    queryFn: ({ signal }) => getErrorReportDetail(questionId, signal),
  });
  const review = useMutation({
    mutationFn: (decision: ReviewErrorRequest) => reviewErrorReport(questionId, decision),
    retry: false,
    onSettled: () => refreshQuestionViews(client),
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

function ReportPagination({ page, hasMore, change }: {
  page: number;
  hasMore?: boolean;
  change: (page: number) => void;
}) {
  if (!page && !hasMore) return null;
  return (
    <nav className="invite-actions" aria-label="Phân trang báo lỗi">
      <button className="button button-secondary" disabled={!page} onClick={() => change(page - 1)}>Trang trước</button>
      <span>Trang {page + 1}</span>
      <button className="button button-secondary" disabled={!hasMore} onClick={() => change(page + 1)}>Trang sau</button>
    </nav>
  );
}

export function ErrorReportQueue() {
  const [open, setOpen] = useState(false);
  return (
    <section className="surface rewards-panel">
      <button className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>Báo lỗi chờ duyệt</button>
      {open && <ErrorReportGroups />}
    </section>
  );
}

const statusOptions = [
  ["PENDING", "pending"],
  ["CONFIRMED", "confirmed"],
  ["REJECTED", "rejected"],
] as const;

function ErrorReportGroups() {
  const [filters, setFilters] = useState<ErrorReportFilters>({ status: "PENDING", page: 0 });
  const [search, setSearch] = useState("");
  const [question, setQuestion] = useState<number>();
  const classes = useAssignedClasses();
  const counts = useQuery({
    queryKey: [...errorReportsKey, "counts"],
    queryFn: ({ signal }) => getErrorReportCounts(signal),
  });
  const groups = useQuery({
    queryKey: [...errorReportsKey, "groups", filters],
    queryFn: ({ signal }) => getErrorReportGroups(filters, signal),
  });

  function update(next: Partial<ErrorReportFilters>) {
    setQuestion(undefined);
    setFilters({ ...filters, page: 0, ...next });
  }

  return (
    <>
      {counts.isPending && <Loading label="Đang tải số phiếu…" />}
      {counts.error && <QueryError error={counts.error} retry={() => void counts.refetch()} />}
      <div className="academic-filters">
        <SelectMenu ariaLabel="Trạng thái báo lỗi" value={filters.status}
          options={statusOptions.map(([status, countKey]) => ({
            value: status,
            label: `${statuses[status]} · ${counts.data?.[countKey] ?? "—"}`,
          }))}
          onChange={status => update({ status: status as ErrorReportFilters["status"] })} />
        <SelectMenu ariaLabel="Lớp của phiếu báo lỗi" value={String(filters.class_id ?? "")}
          options={[
            { value: "", label: "Tất cả lớp được phép" },
            ...(classes.data ?? []).filter(item => validId(item.course_class_id)).map(item => ({
              value: String(item.course_class_id), label: `${item.class_code} · ${item.subject_name}`,
            })),
          ]}
          onChange={id => update({ class_id: routeId(id) })} />
      </div>
      {classes.isPending && <Loading label="Đang tải lớp học phần…" />}
      {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} />}
      <SearchForm label="Tìm câu hỏi bị báo lỗi" placeholder="Tìm theo nội dung câu hỏi…" value={search} maxLength={150}
        onChange={setSearch} onSubmit={event => { event.preventDefault(); update({ q: search.trim() }); }} />
      {groups.error ? <QueryError error={groups.error} retry={() => void groups.refetch()} /> :
        groups.isPending ? <Loading label="Đang tải câu hỏi…" /> : <>
          {!groups.data.items?.length && <EmptyState title="Không có câu hỏi khớp bộ lọc" />}
          {groups.data.items?.map(group => validId(group.question_id) && (
            <article key={group.question_id} className="surface rewards-panel">
              <p className="x-post-meta">
                {[group.subject_name, group.class_code, group.report_count == null ? undefined : `${group.report_count} phiếu`].filter(Boolean).join(" · ")}
              </p>
              <button className="text-button" aria-expanded={question === group.question_id}
                onClick={() => setQuestion(question === group.question_id ? undefined : group.question_id)}>
                {group.content || `Câu hỏi #${group.question_id}`}
              </button>
            </article>
          ))}
          {question && <ErrorReportReview key={question} questionId={question} initiallyOpen />}
          <ReportPagination page={filters.page} hasMore={groups.data.has_more} change={page => update({ page })} />
        </>}
    </>
  );
}

export function MyErrorReports() {
  const [page, setPage] = useState(0);
  const reports = useQuery({
    queryKey: [...errorReportsKey, "mine", page],
    queryFn: ({ signal }) => getMyErrorReports(page, signal),
  });
  if (reports.error) return <QueryError error={reports.error} retry={() => void reports.refetch()} />;
  if (reports.isPending) return <Loading label="Đang tải lịch sử báo lỗi…" />;
  return (
    <section className="surface rewards-panel">
      <h2>Báo lỗi của tôi</h2>
      {!reports.data.items?.length && <EmptyState title="Chưa có báo lỗi trên trang này" />}
      {reports.data.items?.map((item, index) => (
        <article key={item.question_id ?? index} className="surface rewards-panel">
          <p className="x-post-meta">{[item.subject_name, item.submitted_at && formatTime(item.submitted_at)].filter(Boolean).join(" · ")}</p>
          <h3>{item.content || "Câu hỏi được báo lỗi"}</h3>
          {item.description && <p>{item.description}</p>}
          <span className="academic-badge">{item.reviewed === true ? "Đã xử lý" : item.reviewed === false ? "Chờ xử lý" : "Chưa rõ trạng thái"}</span>
        </article>
      ))}
      <ReportPagination page={page} hasMore={reports.data.has_more} change={setPage} />
    </section>
  );
}
