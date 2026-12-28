import { BookOpen, Check, ChevronDown, Clock3, Flag, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/teaching/ui/button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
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
import { ReviewQuestionPreview } from "./ReviewQuestionPreview";

const statuses = { PENDING: "Chờ duyệt", CONFIRMED: "Đã xác nhận", REJECTED: "Đã bác bỏ" };
const reportCountLabels = { PENDING: "chờ xử lý", CONFIRMED: "đã xác nhận", REJECTED: "đã bác bỏ" };
const statusBadgeClass: Record<string, string> = {
  PENDING: "status-pending",
  CONFIRMED: "status-approved",
  REJECTED: "status-rejected",
};

const reportTime = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });
const reportDate = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

function ReportTime({ value, compact = false }: { value?: string; compact?: boolean }) {
  if (!value) return null;
  const full = formatTime(value);
  const date = new Date(value);
  return <time dateTime={value} title={compact ? full : undefined}>
    {compact && !Number.isNaN(date.getTime()) ? `${reportTime.format(date)} · ${reportDate.format(date)}` : full}
  </time>;
}

function ReportDecision({ report, disabled, submit, workspace }: {
  report: Report;
  disabled: boolean;
  submit: (decision: ReviewErrorRequest) => void;
  workspace: boolean;
}) {
  const [notes, setNotes] = useState("");
  const key = report.report_key;
  const badgeClass = report.status ? statusBadgeClass[report.status] || "status-unknown" : "status-unknown";
  return (
    <article className="x-report-decision">
      <div className="x-report-item-header">
        <ReportTime value={report.created_at} compact={workspace} />
        <span className={`academic-badge ${badgeClass}`}>
          {report.status ? statuses[report.status] : "Chưa rõ trạng thái"}
        </span>
      </div>
      <p className="moderation-report-description">{report.description || "Phiếu báo lỗi"}</p>
      {report.review_note && <p>Ghi chú duyệt: {report.review_note}</p>}
      {key && key.length <= 100 && report.status === "PENDING" && (
        <fieldset className="x-report-decision-form" disabled={disabled}>
          {workspace ? (
            <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)}
              aria-label="Ghi chú xử lý (tùy chọn)" placeholder="Ghi chú xử lý (tùy chọn)" />
          ) : <label>
            Ghi chú (tùy chọn)
            <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Nhập ghi chú xử lý cho sinh viên…" />
          </label>}
          <div className="inline-actions">
            {[true, false].map(confirmed => (
              <Button
                key={String(confirmed)}
                type="button"
                className={confirmed ? "moderation-approve" : "moderation-reject"}
                onClick={() => submit({ report_key: key, confirmed, notes: notes.trim() })}
              >
                {confirmed ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
                {confirmed ? "Xác nhận có lỗi" : "Bác báo lỗi"}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </article>
  );
}

export function ErrorReportReview({ questionId, initiallyOpen = false, embedded = false, workspace = embedded, rowContent, rowReportCount }: { questionId: number; initiallyOpen?: boolean; embedded?: boolean; workspace?: boolean; rowContent?: string; rowReportCount?: number }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [decision, setDecision] = useState<ReviewErrorRequest>();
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
    onSuccess: () => setDecision(undefined),
    onSettled: () => refreshQuestionViews(client),
  });
  return (
    <section className="x-report-detail" aria-label="Xét phiếu báo lỗi">
      {!embedded && <div className="x-report-item-header">
        <button
          type="button"
          className="x-report-item-trigger"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Phiếu báo lỗi câu hỏi #{questionId}
        </button>
        <span className="x-question-set-meta">{open ? "Thu gọn" : "Mở xem"}</span>
      </div>}
      {open && <>
        {review.error && !decision && <ErrorNotice message={errorMessage(review.error)} />}
        {review.isSuccess && <p role="status" className="notice notice-success">Đã ghi nhận kết quả xem xét báo lỗi.</p>}
        {detail.error ? <QueryError error={detail.error} retry={() => void detail.refetch()} /> :
          detail.isPending ? <Loading label="Đang tải phiếu…" /> : <div className="moderation-report-detail">
            <div className="moderation-original"><h3>Câu hỏi gốc</h3>
            {workspace ? <ReviewQuestionPreview question={detail.data} showStatement={!rowContent || rowContent !== detail.data.content}
              showAuthorLabel={false} markedAnswerLabel="Đã lưu" /> : <>
              <QuestionContent content={detail.data.content} images={detail.data.image_urls} options={detail.data.options} reveal />
              {detail.data.explanation && <p className="academic-help">Giải thích: {detail.data.explanation}</p>}
            </>}
            {detail.data.confirmed_error && (
              <div>
                <span className="academic-badge status-rejected">Đã thu hồi do sai sót</span>
              </div>
            )}
            </div>
            <div className="moderation-tickets">
              {!!detail.data.reports?.length && <h3>
                {rowReportCount === detail.data.reports.length ? "Phiếu báo lỗi" : `${detail.data.reports.length} phiếu báo lỗi`}
              </h3>}
            {!detail.data.reports?.length && <EmptyState title="Chưa có phiếu báo lỗi" />}
            {detail.data.reports?.map((report, index) =>
              <ReportDecision key={report.report_key ?? index} report={report} workspace={workspace}
                disabled={review.isPending || detail.isFetching || (
                  axios.isAxiosError(review.error) && review.error.response?.status === 403 &&
                  review.variables?.report_key === report.report_key
                )} submit={next => { review.reset(); setDecision(next); }} />)}
            </div>
          </div>}
      </>}
      {decision && <ConfirmDialog
        title={decision.confirmed ? "Xác nhận câu hỏi có lỗi?" : "Bác báo lỗi này?"}
        description={decision.confirmed
          ? "Phiếu sẽ được xác nhận và câu hỏi có thể bị thu hồi do sai sót."
          : "Phiếu này sẽ được ghi nhận là đã bác bỏ. Ghi chú bạn đã nhập sẽ được lưu cùng quyết định."}
        confirmLabel={decision.confirmed ? "Xác nhận có lỗi" : "Bác báo lỗi"}
        pending={review.isPending}
        error={review.isError ? errorMessage(review.error) : undefined}
        onConfirm={() => {
          if (!detail.isFetching && detail.data?.reports?.some(report => report.report_key === decision.report_key && report.status === "PENDING")) {
            review.mutate(decision);
          } else if (!detail.isFetching) setDecision(undefined);
        }}
        onClose={() => setDecision(undefined)}
      />}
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

export function useErrorReportCounts() {
  return useQuery({
    queryKey: [...errorReportsKey, "counts"],
    queryFn: ({ signal }) => getErrorReportCounts(signal),
  });
}

const statusOptions = [
  ["PENDING", "pending"],
  ["CONFIRMED", "confirmed"],
  ["REJECTED", "rejected"],
] as const;

export function ErrorReportGroups() {
  const [params, setParams] = useSearchParams();
  const status = statusOptions.find(([id]) => id === params.get("reportStatus"))?.[0] ?? "PENDING";
  const term = params.get("reportQ") || "";
  const filters: ErrorReportFilters = {
    status, q: term.trim().slice(0, 150) || undefined,
    class_id: routeId(params.get("reportClass") || undefined),
    page: routeId(params.get("reportPage") || undefined) ?? 0,
  };
  const [search, setSearch] = useState(term);
  useEffect(() => setSearch(term), [term]);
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
    const updated = { ...filters, page: 0, ...next };
    const url = new URLSearchParams(params);
    url.set("tab", "reports");
    url.delete("reportQuestion");
    for (const [key, value] of Object.entries({ reportStatus: updated.status, reportQ: updated.q, reportClass: updated.class_id, reportPage: updated.page })) {
      if (value) url.set(key, String(value));
      else url.delete(key);
    }
    setParams(url, { state: { preserveMainFocus: "status" in next || "class_id" in next } });
  }

  return (
    <div className="x-report-panel">
      {counts.isPending && <Loading label="Đang tải số phiếu…" />}
      {counts.error && <QueryError error={counts.error} retry={() => void counts.refetch()} />}
      <div className="x-academic-toolbar moderation-filters">
        <SearchForm
          compact
          searchInput
          submitLabel="Tìm câu hỏi"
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
            variant="compact"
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
            variant="compact"
            ariaLabel="Lớp của phiếu báo lỗi"
            value={String(filters.class_id ?? "")}
            options={[
              { value: "", label: "Tất cả lớp được phép" },
              ...(classes.data ?? []).filter(item => validId(item.course_class_id)).map(item => ({
                value: String(item.course_class_id), label: item.class_code ? `Lớp ${item.class_code}` : item.subject_name || "Lớp học phần",
                description: item.class_code ? item.subject_name : undefined,
              })),
            ]}
            onChange={id => update({ class_id: routeId(id) })}
          />
        </div>
        <button type="button" className="button button-secondary moderation-refresh" disabled={groups.isFetching}
          onClick={() => { void groups.refetch(); void counts.refetch(); }}>
          <RefreshCw size={16} aria-hidden="true" /> Làm mới
        </button>
      </div>
      {classes.isPending && <Loading label="Đang tải lớp học phần…" />}
      {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} />}
      {groups.error ? <QueryError error={groups.error} retry={() => void groups.refetch()} /> :
        groups.isPending ? <Loading label="Đang tải câu hỏi…" /> : <>
          {!groups.data.items?.length && <EmptyState title="Không có câu hỏi khớp bộ lọc" />}
          <div className="moderation-card-list">
            {groups.data.items?.map(group => {
              if (!validId(group.question_id)) return null;
              const questionId = group.question_id;
              const isOpen = question === questionId;
              const panelId = `moderation-report-panel-${questionId}`;
              const titleId = `moderation-report-title-${questionId}`;
              const countId = `moderation-report-count-${questionId}`;
              return (
                <article className="moderation-list-card moderation-report-card" key={questionId}>
                  <button type="button" className="moderation-card-header moderation-report-trigger"
                    aria-expanded={isOpen} aria-controls={panelId} aria-labelledby={titleId}
                    aria-describedby={group.report_count != null ? countId : undefined}
                    onClick={() => setQuestion(isOpen ? undefined : questionId)}>
                    <span className="moderation-entry-icon moderation-report-icon"><Flag size={18} aria-hidden="true" /></span>
                    <span className="moderation-card-heading">
                      <strong id={titleId} className="moderation-entry-title">{group.content || `Câu hỏi #${questionId}`}</strong>
                      <span className="moderation-meta">
                        {group.subject_name && <span><BookOpen size={16} aria-hidden="true" />{group.subject_name}</span>}
                        {group.class_code && <span>Lớp {group.class_code}</span>}
                        {group.last_activity && <span><Clock3 size={16} aria-hidden="true" /><ReportTime value={group.last_activity} compact /></span>}
                      </span>
                    </span>
                    <span className="moderation-report-end">
                      {group.report_count != null && <span id={countId} className={`academic-badge ${statusBadgeClass[status]}`}>
                        {group.report_count} {reportCountLabels[status]}
                      </span>}
                      <ChevronDown className="moderation-report-chevron" size={16} aria-hidden="true" />
                    </span>
                  </button>
                  <div id={panelId} hidden={!isOpen}>
                    {isOpen && <ErrorReportReview questionId={questionId} initiallyOpen embedded
                      rowContent={group.content} rowReportCount={group.report_count} />}
                  </div>
                </article>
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
    <section className="x-report-panel learning-my-reports" aria-label="Lịch sử báo lỗi">
      {!reports.data.items?.length && (
        <EmptyState
          title="Bạn chưa gửi báo lỗi câu hỏi nào"
          action={
            <Link className="button button-primary" to="/practice-catalog">
              Về kho luyện tập
            </Link>
          }
        />
      )}
      <div className="x-report-list">
        {reports.data.items?.map((item, index) => (
          <article key={item.question_id ?? index} className="x-report-item">
            <div className="x-report-item-header">
              <p className="x-question-set-meta learning-report-meta">
                <Flag size={15} aria-hidden="true" />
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
                {item.reviewed === true ? <Check size={14} aria-hidden="true" /> : item.reviewed === false ? <Clock3 size={14} aria-hidden="true" /> : null}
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
