import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { Link } from "react-router";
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
const statusBadgeClass: Record<string, string> = {
  PENDING: "status-pending",
  CONFIRMED: "status-approved",
  REJECTED: "status-rejected",
};

function ReportDecision({ report, disabled, submit }: {
  report: Report;
  disabled: boolean;
  submit: (decision: ReviewErrorRequest) => void;
}) {
  const [notes, setNotes] = useState("");
  const key = report.report_key;
  const badgeClass = report.status ? statusBadgeClass[report.status] || "status-unknown" : "status-unknown";
  return (
    <article className="x-report-decision">
      <div className="x-report-item-header">
        <strong>{report.description || "Phiếu báo lỗi"}</strong>
        <span className={`academic-badge ${badgeClass}`}>
          {report.status ? statuses[report.status] : "Chưa rõ trạng thái"}
        </span>
      </div>
      {report.review_note && <p>Ghi chú duyệt: {report.review_note}</p>}
      {key && key.length <= 100 && report.status === "PENDING" && (
        <fieldset className="x-report-decision-form" disabled={disabled}>
          <label>
            Ghi chú (tùy chọn)
            <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Nhập ghi chú xử lý cho sinh viên…" />
          </label>
          <div className="inline-actions">
            {[true, false].map(confirmed => (
              <button
                key={String(confirmed)}
                type="button"
                className={confirmed ? "button button-primary" : "button button-secondary"}
                onClick={() => submit({ report_key: key, confirmed, notes: notes.trim() })}
              >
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
    <section className="x-report-detail" aria-label="Xét phiếu báo lỗi">
      <div className="x-report-item-header">
        <button
          type="button"
          className="x-report-item-trigger"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Phiếu báo lỗi câu hỏi #{questionId}
        </button>
        <span className="x-question-set-meta">{open ? "Thu gọn" : "Mở xem"}</span>
      </div>
      {open && <>
        {review.error && <ErrorNotice message={errorMessage(review.error)} />}
        {review.isSuccess && <p role="status" className="notice notice-success">Đã ghi nhận kết quả xem xét báo lỗi.</p>}
        {detail.error ? <QueryError error={detail.error} retry={() => void detail.refetch()} /> :
          detail.isPending ? <Loading label="Đang tải phiếu…" /> : <>
            <QuestionContent content={detail.data.content} images={detail.data.image_urls} options={detail.data.options} reveal />
            {detail.data.explanation && <p className="academic-help">Giải thích: {detail.data.explanation}</p>}
            {detail.data.confirmed_error && (
              <div>
                <span className="academic-badge status-rejected">Đã thu hồi do sai sót</span>
              </div>
            )}
            {!detail.data.reports?.length && <EmptyState title="Chưa có phiếu báo lỗi" />}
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
    <nav className="x-academic-pagination" aria-label="Phân trang báo lỗi">
      <span>Trang {page + 1}</span>
      <div className="x-academic-pagination-actions">
        <button type="button" className="button button-secondary" disabled={!page} onClick={() => change(page - 1)}>Trang trước</button>
        <button type="button" className="button button-secondary" disabled={!hasMore} onClick={() => change(page + 1)}>Trang sau</button>
      </div>
    </nav>
  );
}

export function ErrorReportQueue() {
  const [open, setOpen] = useState(false);
  const counts = useQuery({
    queryKey: [...errorReportsKey, "counts"],
    queryFn: ({ signal }) => getErrorReportCounts(signal),
  });
  const pendingCount = counts.data?.pending;
  return (
    <section className="x-report-queue">
      <button
        type="button"
        className="x-report-queue-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="x-report-queue-title">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>Báo lỗi chờ duyệt</span>
          {pendingCount != null && pendingCount > 0 && (
            <span className="academic-badge status-pending">{pendingCount}</span>
          )}
        </span>
        {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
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
    <div className="x-report-panel">
      {counts.isPending && <Loading label="Đang tải số phiếu…" />}
      {counts.error && <QueryError error={counts.error} retry={() => void counts.refetch()} />}
      <div className="x-academic-toolbar">
        <SearchForm
          compact
          label="Tìm câu hỏi bị báo lỗi"
          placeholder="Tìm nội dung câu hỏi…"
          value={search}
          maxLength={150}
          onChange={setSearch}
          onSubmit={event => {
            event.preventDefault();
            update({ q: search.trim() });
          }}
        />
        <div className="x-academic-filter">
          <SelectMenu
            variant="pill"
            ariaLabel="Trạng thái báo lỗi"
            value={filters.status}
            options={statusOptions.map(([status, countKey]) => ({
              value: status,
              label: `${statuses[status]} · ${counts.data?.[countKey] ?? "—"}`,
            }))}
            onChange={status => update({ status: status as ErrorReportFilters["status"] })}
          />
        </div>
        <div className="x-academic-filter">
          <SelectMenu
            variant="pill"
            ariaLabel="Lớp của phiếu báo lỗi"
            value={String(filters.class_id ?? "")}
            options={[
              { value: "", label: "Tất cả lớp được phép" },
              ...(classes.data ?? []).filter(item => validId(item.course_class_id)).map(item => ({
                value: String(item.course_class_id), label: `${item.class_code} · ${item.subject_name}`,
              })),
            ]}
            onChange={id => update({ class_id: routeId(id) })}
          />
        </div>
      </div>
      {classes.isPending && <Loading label="Đang tải lớp học phần…" />}
      {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} />}
      {groups.error ? <QueryError error={groups.error} retry={() => void groups.refetch()} /> :
        groups.isPending ? <Loading label="Đang tải câu hỏi…" /> : <>
          {!groups.data.items?.length && <EmptyState title="Không có câu hỏi khớp bộ lọc" />}
          <div className="x-report-list">
            {groups.data.items?.map(group => {
              if (!validId(group.question_id)) return null;
              const isOpen = question === group.question_id;
              return (
                <div key={group.question_id}>
                  <article className={`x-report-item ${isOpen ? "x-report-item-active" : ""}`}>
                    <p className="x-question-set-meta">
                      {[group.subject_name, group.class_code, group.report_count == null ? undefined : `${group.report_count} phiếu`].filter(Boolean).join(" · ")}
                    </p>
                    <button
                      type="button"
                      className="x-report-item-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setQuestion(isOpen ? undefined : group.question_id)}
                    >
                      {group.content || `Câu hỏi #${group.question_id}`}
                    </button>
                  </article>
                  {isOpen && <ErrorReportReview key={group.question_id} questionId={group.question_id} initiallyOpen />}
                </div>
              );
            })}
          </div>
          <ReportPagination page={filters.page} hasMore={groups.data.has_more} change={page => update({ page })} />
        </>}
    </div>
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
    <section className="x-report-panel">
      <div className="x-report-panel-head">
        <h2>Báo lỗi của tôi</h2>
      </div>
      {!reports.data.items?.length && (
        <EmptyState
          title="Bạn chưa gửi báo lỗi câu hỏi nào"
          description="Khi phát hiện sai sót trong lúc luyện tập, hãy báo lỗi để giảng viên kiểm tra và nhận thưởng."
          action={
            <Link className="button button-primary" to="/practice-catalog">
              Mở kho luyện tập
            </Link>
          }
        />
      )}
      <div className="x-report-list">
        {reports.data.items?.map((item, index) => (
          <article key={item.question_id ?? index} className="x-report-item">
            <div className="x-report-item-header">
              <p className="x-question-set-meta">
                {[item.subject_name, item.submitted_at && formatTime(item.submitted_at)].filter(Boolean).join(" · ")}
              </p>
              <span
                className={`academic-badge ${
                  item.reviewed === true
                    ? "status-approved"
                    : item.reviewed === false
                      ? "status-pending"
                      : "status-unknown"
                }`}
              >
                {item.reviewed === true ? "Đã xử lý" : item.reviewed === false ? "Chờ xử lý" : "Chưa rõ trạng thái"}
              </span>
            </div>
            <h3>{item.content || "Câu hỏi được báo lỗi"}</h3>
            {item.description && <p>{item.description}</p>}
          </article>
        ))}
      </div>
      <ReportPagination page={page} hasMore={reports.data.has_more} change={setPage} />
    </section>
  );
}
