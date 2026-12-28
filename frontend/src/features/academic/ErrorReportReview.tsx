import { RefreshButton } from "./RefreshButton";
import { useLiveSearch } from "../../lib/useLiveSearch";
import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/teaching/ui/button";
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

const statuses = { PENDING: "Chờ duyệt", CONFIRMED: "Đã xác nhận", REJECTED: "Đã từ chối" };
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
        <time dateTime={report.created_at}>{report.created_at ? formatTime(report.created_at) : ""}</time>
        <span className={`academic-badge ${badgeClass}`}>
          {report.status ? statuses[report.status] : "Chưa rõ trạng thái"}
        </span>
      </div>
      <p className="moderation-report-description">{report.description || "Phiếu báo lỗi"}</p>
      {report.review_note && <p>Ghi chú duyệt: {report.review_note}</p>}
      {key && key.length <= 100 && report.status === "PENDING" && (
        <fieldset className="x-report-decision-form" disabled={disabled}>
          <label>
            Ghi chú (tùy chọn)
            <textarea rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Nhập ghi chú xử lý cho sinh viên…" />
          </label>
          <div className="inline-actions">
            {[true, false].map(confirmed => (
              <Button
                key={String(confirmed)}
                type="button"
                className={confirmed ? "moderation-approve" : "moderation-reject"}
                onClick={() => submit({ report_key: key, confirmed, notes: notes.trim() })}
              >
                {confirmed ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
                {confirmed ? "Xác nhận có lỗi" : "Từ chối"}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </article>
  );
}

export function ErrorReportReview({ questionId, initiallyOpen = false, embedded = false, workspace = embedded, subject, classCode, fallbackContent }: {
  questionId: number;
  initiallyOpen?: boolean;
  embedded?: boolean;
  workspace?: boolean;
  subject?: string;
  classCode?: string;
  fallbackContent?: string;
}) {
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
        {review.error && <ErrorNotice message={errorMessage(review.error)} />}
        {review.isSuccess && <p role="status" className="notice notice-success">Đã ghi nhận kết quả xem xét báo lỗi.</p>}
        {detail.error ? <QueryError error={detail.error} retry={() => void detail.refetch()} /> :
          detail.isPending ? <Loading label="Đang tải phiếu…" /> : <div className="moderation-report-detail">
            <div className="moderation-original">
            {workspace ? <>
              <h3>{[detail.data.subject_name || subject, detail.data.class_code || classCode].filter(Boolean).join(" · ") || `Câu hỏi #${questionId}`}</h3>
              <ReviewQuestionPreview question={{
                ...detail.data,
                content: detail.data.content || fallbackContent,
                image_urls: detail.data.image_urls,
                explanation: detail.data.explanation,
              }} inlineCorrect showAuthorLabel={false} />
            </> : <>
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
              <h3>{detail.data.reports?.length ?? 0} báo lỗi · {detail.data.reports?.filter(report => report.status === "PENDING").length ?? 0} chờ duyệt</h3>
            {!detail.data.reports?.length && <EmptyState title="Chưa có phiếu báo lỗi" />}
            {detail.data.reports?.map((report, index) =>
              <ReportDecision key={report.report_key ?? index} report={report}
                disabled={review.isPending || detail.isFetching || (
                  axios.isAxiosError(review.error) && review.error.response?.status === 403 &&
                  review.variables?.report_key === report.report_key
                )} submit={decision => review.mutate(decision)} />)}
            </div>
          </div>}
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
  const liveSearch = useLiveSearch(term, value => update({ q: value }));
  const [search, setSearch] = useState(term);
  useEffect(() => setSearch(term), [term]);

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
    const updated = { ...filters, page: 0, ...next };
    const url = new URLSearchParams(params);
    url.set("tab", "reports");
    url.delete("reportQuestion");
    for (const [key, value] of Object.entries({ reportStatus: updated.status, reportQ: updated.q, reportClass: updated.class_id, reportPage: updated.page })) {
      if (value) url.set(key, String(value));
      else url.delete(key);
    }
    setParams(url, { replace: "q" in next, state: { preserveMainFocus: true } });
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
          onChange={value => { setSearch(value); liveSearch(value); }}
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
        <RefreshButton fetching={groups.isFetching || counts.isFetching}
          refresh={() => Promise.allSettled([groups.refetch(), counts.refetch()])} />
      </div>
      {classes.isPending && <Loading label="Đang tải lớp học phần…" />}
      {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} />}
      {groups.error ? <QueryError error={groups.error} retry={() => void groups.refetch()} /> :
        groups.isPending ? <Loading label="Đang tải câu hỏi…" /> : <>
          {!groups.data.items?.length && <EmptyState title="Không có câu hỏi khớp bộ lọc" />}
          <h2>Th?m ??nh b?o l?i</h2>
          <h2>Thẩm định báo lỗi</h2>
          <div className="moderation-card-list">
            {groups.data.items?.map(group => {
              if (!validId(group.question_id)) return null;
              const questionId = group.question_id;
              return (
                <div className="report-review-card" key={questionId}>
                  <ErrorReportReview questionId={questionId} initiallyOpen embedded
                    subject={group.subject_name} classCode={group.class_code} fallbackContent={group.content} />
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
