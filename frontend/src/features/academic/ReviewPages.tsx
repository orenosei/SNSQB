import { isAxiosError } from "axios";
import { useBackTarget } from "../../lib/useBackTarget";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { AlertTriangle, ArrowRight, BookOpen, Check, ChevronDown, ClipboardList, Clock3, Columns2, FileText, Flag, Pencil, RefreshCw, Sparkles, UserRound, X } from "lucide-react";
import { ConfirmDialog, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { SearchForm } from "../../components/SearchForm";
import {
  EmptyState,
  QueryError,
} from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import {
  usePendingReviews,
  useMyClasses,
  getAcademic,
  openReview,
  approveQuestions,
  rejectQuestions,
  completeReview,
  editQuestion,
  refreshAcademic,
  requireResult,
} from "./api";
import { AcademicPage, QuestionRejectionReason, questionStatus, rejectionLabels, StatusBadge } from "./components";
import { ErrorReportGroups, ErrorReportReview, useErrorReportCounts } from "./ErrorReportReview";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/teaching/ui/tabs";
import { Checkbox } from "@/components/teaching/ui/checkbox";
import { TeachingDialog } from "@/components/teaching/ui/dialog";
import { Tooltip } from "@/components/teaching/ui/tooltip";
import { Button } from "@/components/teaching/ui/button";
import { imageUrl } from "../../components/Avatar";
import { ReviewQuestionPreview, type ReviewQuestion } from "./ReviewQuestionPreview";
import { DuplicateMatches, RefineQuestion, duplicateKindLabels, duplicateScopeLabels } from "./QuestionActions";
import {
  emptyQuestion,
  QuestionEditor,
  validateQuestion,
  type QuestionDraft,
} from "./QuestionEditor";
import type {
  SessionDetailReviewResponse,
  SessionQuestionReviewDto,
} from "./types";

const reviewDetailKey = (id: number) => ["academic", "review-detail", id] as const;

async function loadReviewSession(id: number) {
  return requireResult(await openReview(id));
}

export function ReviewListPage() {
  const [params, setParams] = useSearchParams();
  const reportQuestion = routeId(params.get("reportQuestion") || undefined);
  const tab = params.get("tab") === "reports" || (!params.has("tab") && !!reportQuestion) ? "reports" : "proposals";
  const pending = useErrorReportCounts().data?.pending;
  return (
    <AcademicPage className="moderation-workspace" title="Kiểm duyệt">
      <Tabs value={tab} activationMode="manual" onValueChange={id => setParams(previous => {
        const next = new URLSearchParams(previous);
        next.set("tab", id);
        return next;
      }, { state: { preserveMainFocus: true } })}>
        <TabsList aria-label="Công việc kiểm duyệt">
          <TabsTrigger value="proposals"><ClipboardList size={17} aria-hidden="true" />Duyệt đề xuất</TabsTrigger>
          <TabsTrigger value="reports"><Flag size={17} aria-hidden="true" />Báo lỗi câu hỏi{pending != null && <span className="academic-badge status-pending">{pending} phiếu chờ</span>}</TabsTrigger>
        </TabsList>
        <TabsContent value="proposals"><ProposalQueue /></TabsContent>
        <TabsContent value="reports">
          {reportQuestion && <ErrorReportReview key={reportQuestion} questionId={reportQuestion} initiallyOpen workspace />}
          <ErrorReportGroups />
        </TabsContent>
      </Tabs>
    </AcademicPage>
  );
}

function ProposalQueue() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const courseClass = params.get("class") || "";
  const q = (params.get("q") || "").trim();
  const [search, setSearch] = useState(q);
  useEffect(() => {
    setSearch(q);
  }, [q]);
  const sort = params.get("sort") === "default" ? undefined : "created_at";
  const before = routeId(params.get("before") || undefined);
  const after = before ? undefined : routeId(params.get("after") || undefined);
  const classes = useMyClasses();
  const query = usePendingReviews({ courseClass: routeId(courseClass), q: q || undefined, sort, before, after });
  const open = useMutation({
    mutationFn: loadReviewSession,
    onSuccess: (data, id) => {
      client.setQueryData(reviewDetailKey(id), data);
      void client.invalidateQueries({ queryKey: ["academic", "reviews"], refetchType: "none" });
    },
  });
  const sessions = query.data?.items || [];
  const pagination = query.data?.pagination;
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("before");
    next.delete("after");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { state: { preserveMainFocus: key === "class" || key === "sort" } });
  }
  const backTo = params.size ? `/lecturer/reviews?${params}` : "/lecturer/reviews";
  return (
    <>
      <div className="x-academic-toolbar moderation-filters">
        <SearchForm
          compact
          searchInput
          submitLabel="Tìm phiên"
          label="Tìm phiên duyệt"
          placeholder="Tìm theo tiêu đề hoặc nội dung…"
          value={search}
          onChange={setSearch}
          onSubmit={(event) => {
            event.preventDefault();
            change("q", search.trim());
          }}
        />
        <div className="x-academic-filter">
          <SelectMenu
            variant="compact"
            ariaLabel="Lớp học phần"
            value={courseClass}
            onChange={(value) => change("class", value)}
            options={[
              { value: "", label: "Tất cả lớp" },
              ...(classes.data ?? []).map((item) => ({
                value: String(item.course_class_id),
                label: item.class_code ? `Lớp ${item.class_code}` : item.subject_name || "Lớp học phần",
                description: item.class_code ? item.subject_name : undefined,
              })),
            ]}
          />
        </div>
        <div className="x-academic-filter">
          <SelectMenu
            variant="compact"
            ariaLabel="Sắp xếp phiên"
            value={sort || "default"}
            onChange={(value) => change("sort", value)}
            options={[
              { value: "created_at", label: "Theo ngày tạo" },
              { value: "default", label: "Mặc định" },
            ]}
          />
        </div>
        <Button type="button" className="moderation-refresh" disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw size={16} aria-hidden="true" /> Làm mới
        </Button>
      </div>
      {classes.error && (
        <QueryError
          error={classes.error}
          retry={() => void classes.refetch()}
        />
      )}
      {query.isPending ? (
        <Loading label="Đang tải phiên chờ duyệt…" />
      ) : (
        <>
          {!sessions.length && !query.error && (
            <EmptyState title="Chưa có phiên chờ duyệt" />
          )}
          {!!sessions.length && <ul className="moderation-card-list">
            {sessions.map((session, index) => {
              const sessionId = session.session_id;
              const title = session.title || (validId(sessionId) ? `Phiên #${sessionId}` : "Phiên đề xuất");
              const assignedSubject = classes.data?.find(item =>
                session.class_code && item.class_code === session.class_code && item.subject_code === session.subject_code
              )?.subject_name;
              const subject = assignedSubject || (session.topic !== session.title ? session.topic : undefined);
              const course = [session.subject_code, subject].filter(Boolean).join(" · ");
              const description = session.content?.trim();
              const showDescription = description && ![title, subject, course].some(value =>
                value?.trim().normalize().toLocaleLowerCase("vi") === description.normalize().toLocaleLowerCase("vi")
              );
              const longDescription = description && (description.length > 160 || description.includes("\n"));
              const author = session.author?.full_name;
              const date = session.created_at;
              const reviewing = session.status === "REVIEWING";
              return (
                <li className="moderation-list-card moderation-proposal-card" key={sessionId ?? index}>
                  <header className="moderation-card-header">
                    <span className="moderation-entry-icon"><FileText size={19} aria-hidden="true" /></span>
                    <div className="moderation-card-heading">
                      <h2 className="moderation-entry-title">{title}</h2>
                      {session.title && validId(sessionId) && <span className="moderation-meta">Phiên #{sessionId}</span>}
                    </div>
                    <StatusBadge value={session.status} />
                  </header>
                  {(course || session.class_code || session.semester_name || showDescription) && (
                    <div className="moderation-card-body">
                      {(course || session.class_code || session.semester_name) && (
                        <div className="moderation-proposal-course">
                          {course && <p className="moderation-course"><BookOpen size={16} aria-hidden="true" />{course}</p>}
                          <div className="moderation-meta">
                            {session.class_code && <span>Lớp {session.class_code}</span>}
                            {session.semester_name && <span>Học kỳ {session.semester_name}</span>}
                          </div>
                        </div>
                      )}
                      {showDescription && (longDescription ? (
                        <details className="moderation-proposal-description">
                          <summary><ChevronDown size={16} aria-hidden="true" /> Nội dung đề xuất</summary>
                          <p>{description}</p>
                        </details>
                      ) : <p className="moderation-proposal-description">{description}</p>)}
                    </div>
                  )}
                  {(author || date || validId(sessionId)) && (
                    <footer className="moderation-card-footer">
                      <div className="moderation-meta">
                        {author && <span><UserRound size={16} aria-hidden="true" />{author}</span>}
                        {date && <time dateTime={date}><Clock3 size={16} aria-hidden="true" />{formatTime(date)}</time>}
                      </div>
                      {validId(sessionId) && (
                        <Button type="button" variant="secondary" className={reviewing ? "moderation-resume" : undefined}
                          disabled={open.isPending}
                          onClick={() => open.mutate(sessionId, {
                            onSuccess: () => navigate(`/lecturer/reviews/${sessionId}`, { state: { backTo } }),
                          })}>
                          {open.isPending && open.variables === sessionId
                            ? "Đang mở phiên…" : reviewing ? "Tiếp tục duyệt" : "Bắt đầu duyệt"}
                          <ArrowRight size={16} aria-hidden="true" />
                        </Button>
                      )}
                    </footer>
                  )}
                  {open.isError && open.variables === sessionId && (
                    <ErrorNotice message={errorMessage(open.error)} />
                  )}
                </li>
              );
            })}
          </ul>}
          {query.error && (
            <QueryError
              error={query.error}
              retry={() => void query.refetch()}
            />
          )}
          {(pagination?.has_prev && validId(pagination.before)) ||
          (pagination?.has_next && validId(pagination.after)) ? (
            <nav className="x-academic-pagination" aria-label="Phân trang phiên duyệt">
              <div className="x-academic-pagination-actions">
                {pagination?.has_prev && validId(pagination.before) && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => change("before", String(pagination.before))}
                  >
                    Trang trước
                  </button>
                )}
                {pagination?.has_next && validId(pagination.after) && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => change("after", String(pagination.after))}
                  >
                    Trang sau
                  </button>
                )}
              </div>
            </nav>
          ) : null}
        </>
      )}
    </>
  );
}
export function ReviewDetailPage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  return id ? (
    <ReviewSession key={id} id={id} />
  ) : (
    <AcademicPage backTo="/lecturer/reviews">
      <ErrorNotice message="Mã phiên duyệt không hợp lệ." />
    </AcademicPage>
  );
}
type ReviewWarning = NonNullable<SessionDetailReviewResponse["duplicate_warnings"]>[number];

function warningPercent(warning: ReviewWarning) {
  const { similarity_score: score } = warning;
  if (warning.kind === "EXACT" || warning.kind === "ANSWER_CONFLICT" || score == null || !Number.isFinite(score) || score <= 0 || score > 1) return "";
  return new Intl.NumberFormat("vi-VN", { style: "percent" }).format(score);
}

function WarningItem({ warning, match, showMetadata = true }: {
  warning: ReviewWarning;
  match?: ReviewQuestion;
  showMetadata?: boolean;
}) {
  const matchId = warning.similar_question_id;
  const snippet = (warning.matched_snippet || warning.matched_snipet)?.trim();
  const matchText = [match?.content, match?.explanation, ...(match?.options ?? []).map(option => option.text)];
  const showSnippet = snippet && !matchText.some(text => text?.includes(snippet));
  const href = imageUrl(warning.media_url);
  const matchImages = [...(match?.image_urls ?? []), ...(match?.options ?? []).map(option => option.media_url)];
  const showImage = href && !matchImages.some(url => imageUrl(url) === href);
  if (!showMetadata && !showSnippet && !showImage) return null;
  return (
    <div className="x-inline-warning-item">
      {showMetadata && <div className="x-inline-warning-meta">
        <span>Câu đối sánh {validId(matchId) ? `#${matchId}` : ""}{warningPercent(warning) && ` · ${warningPercent(warning)}`}</span>
        {warning.kind && <span className="academic-badge" data-warning-kind={warning.kind}>
          {duplicateKindLabels[warning.kind] || "Cần đối chiếu"}
        </span>}
        {warning.scope && <span className="moderation-meta">{duplicateScopeLabels[warning.scope] || "Nguồn đối sánh"}</span>}
      </div>}
      {(showSnippet || showImage) && (
        <p className="x-inline-warning-snippet">
          {showSnippet && snippet}
          {showImage && (
            <>
              {showSnippet ? " · " : ""}
              <a href={href} target="_blank" rel="noopener noreferrer">
                Xem ảnh đối sánh
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function groupWarningsByQuestion(
  items: SessionQuestionReviewDto[] = [],
  warnings: ReviewWarning[] = [],
) {
  const byIndex = new Map<number, ReviewWarning[]>();
  const unmatched: ReviewWarning[] = [];
  for (const warning of warnings) {
    let targetIndex = -1;
    if (validId(warning.question_id)) {
      targetIndex = items.findIndex((item) => item.question_id === warning.question_id);
    }
    if (
      !validId(warning.question_id) &&
      typeof warning.question_index === "number" &&
      warning.question_index >= 0 &&
      warning.question_index < items.length
    ) {
      targetIndex = warning.question_index;
    }
    if (targetIndex >= 0) {
      const list = byIndex.get(targetIndex) ?? [];
      list.push(warning);
      byIndex.set(targetIndex, list);
    } else {
      unmatched.push(warning);
    }
  }
  return { byIndex, unmatched };
}

function ReviewSession({ id }: { id: number }) {
  const backTo = useBackTarget("/lecturer/reviews");
  const client = useQueryClient();
  const reviewKey = reviewDetailKey(id);
  // The detail endpoint can change session status. Only read the cache on navigation.
  const { data: review } = useQuery<SessionDetailReviewResponse>({ queryKey: reviewKey, queryFn: skipToken });
  const completed = review?.session_status === "RESOLVED";
  const [questionTool, setQuestionTool] = useState<{
    id: number;
    type: "matches" | "ai";
  }>();
  const [activeQuestion, setActiveQuestion] = useState<number>();
  const sessionRef = useRef<HTMLDivElement>(null);
  const decisionBarRef = useRef<HTMLDivElement>(null);
  const [single, setSingle] = useState<number>();
  const [singleReason, setSingleReason] = useState("");
  const [singleCode, setSingleCode] = useState<SessionQuestionReviewDto["rejection_code"]>();
  const [selected, setSelected] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  const [rejectionCode, setRejectionCode] = useState<SessionQuestionReviewDto["rejection_code"]>();
  const [confirm, setConfirm] = useState<"approve" | "reject" | "complete">();
  const [editing, setEditing] = useState<SessionQuestionReviewDto>();
  const open = useMutation({
    mutationFn: () => loadReviewSession(id),
    onSuccess: (data) => {
      client.setQueryData(reviewKey, data);
      setSelected([]);
    },
  });

  const action = useMutation({
    mutationFn: async (decision: {
      kind: "approve" | "reject" | "complete";
      ids: number[];
      reason: string;
      code?: SessionQuestionReviewDto["rejection_code"];
    }) => {
      if (decision.kind === "approve") await approveQuestions(decision.ids);
      else if (decision.kind === "reject") await rejectQuestions(decision.ids, decision.reason, decision.code);
      else await completeReview(id);
      return decision.kind;
    },
    onSuccess: async (kind, decision) => {
      client.setQueryData<SessionDetailReviewResponse>(reviewKey, current => current ? {
        ...current,
        ...(kind === "complete" ? { session_status: "RESOLVED" } : {}),
        items: current.items?.map(question =>
          (kind === "complete" && question.status === "PENDING") ||
          (kind !== "complete" && validId(question.question_id) && decision.ids.includes(question.question_id))
            ? { ...question, status: kind === "approve" ? "APPROVED" : "REJECTED",
                ...(kind === "reject" ? { rejection_code: decision.code, rejection_reason: decision.reason.trim() } : {}) }
            : question),
      } : current);
      setSelected(items => kind === "complete" ? [] : items.filter(item => !decision.ids.includes(item)));
      setConfirm(undefined);
      setSingle(undefined);
      await refreshAcademic(client);
    },
  });
  const questionCount = review?.items?.length ?? 0;
  useEffect(() => {
    const session = sessionRef.current;
    if (!session || !questionCount) return;
    const cards = Array.from(session.querySelectorAll(".moderation-questions > article"));
    let frame = 0;
    function updateCurrent() {
      const readingLine = window.innerHeight / 3;
      const index = cards.reduce((current, card, position) =>
        card.getBoundingClientRect().top <= readingLine ? position : current, 0);
      setActiveQuestion(index);
    }
    function onScroll() {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(updateCurrent);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [questionCount, id]);

  useEffect(() => {
    const session = sessionRef.current;
    const bar = decisionBarRef.current;
    if (!session || !bar) return;
    const observer = new ResizeObserver(() =>
      session.style.setProperty("--review-action-height", `${bar.offsetHeight}px`));
    observer.observe(bar);
    return () => {
      observer.disconnect();
      session.style.removeProperty("--review-action-height");
    };
  }, [questionCount, completed]);

  function ask(kind: "approve" | "reject" | "complete", questionId?: number) {
    action.reset();
    setSingle(questionId);
    setSingleReason("");
    setSingleCode(undefined);
    setConfirm(kind);
  }
  const questions = review?.items ?? [];
  const pending = questions.filter(question => question.status === "PENDING").length;
  const approved = questions.filter(question => question.status === "APPROVED").length;
  const rejected = questions.filter(question => question.status === "REJECTED").length;
  const processed = approved + rejected;
  const rejectReason = single === undefined ? reason : singleReason;
  const rejectCode = single === undefined ? rejectionCode : singleCode;
  const setRejectReason = single === undefined ? setReason : setSingleReason;
  const setRejectCode = single === undefined ? setRejectionCode : setSingleCode;
  const totalWarnings = review?.duplicate_warnings?.length ?? 0;
  const { byIndex: warningsByIndex, unmatched: unmatchedWarnings } =
    groupWarningsByQuestion(review?.items, review?.duplicate_warnings);
  const matchWarnings = questionTool?.type === "matches"
    ? warningsByIndex.get(questions.findIndex(question => question.question_id === questionTool.id))
    : undefined;
  return (
    <AcademicPage className="moderation-workspace" title={`Duyệt phiên #${id}`} backTo={backTo}>
      {!review ? (
        <ErrorNotice message="Hãy mở phiên từ danh sách kiểm duyệt." />
      ) : (
        <>
          <div className="x-review-toolbar-row">
            <div className="moderation-meta"><StatusBadge value={review.session_status} /><span>{review.items?.length ?? 0} câu hỏi</span></div>
            <button
              type="button"
              className="text-button"
              disabled={open.isPending || action.isPending || !!editing}
              onClick={() => open.mutate()}
            >
              <RefreshCw size={16} aria-hidden="true" /> {open.isPending ? "Đang tải lại phiên…" : "Tải lại trạng thái phiên"}
            </button>
          </div>
          {open.isError && <ErrorNotice message={errorMessage(open.error)} />}
          {unmatchedWarnings.length > 0 && (
            <div className="moderation-unmatched-warnings">
              <span className="x-question-set-meta">Cảnh báo chưa gắn được vào câu cụ thể:</span>
              {unmatchedWarnings.map((warning, idx) => <WarningItem key={idx} warning={warning} />)}
            </div>
          )}
          {review.quality_warning && (
            <p className="notice">{review.quality_warning}</p>
          )}
          {action.isSuccess && action.data === "approve" && (
            <p className="notice notice-success" role="status">
              Đã ghi quyết định phê duyệt.
            </p>
          )}
          {completed && (
            <div className="notice notice-success" role="status">
              Đã chốt phiên duyệt. Các câu còn chờ đã được từ chối.
            </div>
          )}
          <div className="moderation-session" ref={sessionRef}>
          <div className="moderation-session-rail">
            <aside className="moderation-progress" aria-label="Tiến độ duyệt">
              <div className="moderation-progress-summary">
                <h2><span className="moderation-entry-icon"><ClipboardList size={17} aria-hidden="true" /></span> Tiến độ duyệt</h2>
                <p><strong>{processed}<span>/{questions.length}</span></strong> câu đã xử lý</p>
                {!!questions.length && <progress aria-label="Số câu đã xử lý" max={questions.length} value={processed} />}
              </div>
              <dl className="moderation-progress-counts">
                <div><dt>Chờ duyệt</dt><dd>{pending}</dd></div>
                <div data-status="APPROVED"><dt>Đã duyệt</dt><dd>{approved}</dd></div>
                <div data-status="REJECTED"><dt>Từ chối</dt><dd>{rejected}</dd></div>
              </dl>
              <nav aria-label="Chuyển đến câu hỏi">
                {review.items?.map((question, index) => {
                  const warned = warningsByIndex.has(index);
                  const status = question.status && questionStatus[question.status as keyof typeof questionStatus] || "Chưa rõ trạng thái";
                  const label = `Câu ${index + 1} · ${status}${warned ? " · Có cảnh báo" : ""}`;
                  return <Tooltip key={question.question_id ?? index} label={label}>
                  <a href={`#review-question-${index + 1}`}
                    aria-label={label} aria-current={activeQuestion === index ? "location" : undefined}
                    onClick={() => setActiveQuestion(index)} data-status={question.status}>
                    {index + 1}
                    {question.status === "APPROVED" && <Check size={12} aria-hidden="true" />}
                    {question.status === "REJECTED" && <X size={12} aria-hidden="true" />}
                    {warned && <span className="moderation-nav-warning" aria-hidden="true" />}
                  </a></Tooltip>;
                })}
              </nav>
              {totalWarnings > 0 && (
                <>
                  <hr className="moderation-progress-separator" />
                  <p className="moderation-progress-warning" role="status">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {totalWarnings} cảnh báo trên {warningsByIndex.size} câu
                  </p>
                </>
              )}
            </aside>
          </div>
          <div className="question-stack moderation-questions">
            {review.items?.map((question, index) => {
              const questionWarnings = warningsByIndex.get(index) ?? [];
              const questionId = question.question_id;
              const isSelected = validId(questionId) && selected.includes(questionId);
              return (
              <article
                id={`review-question-${index + 1}`}
                className="surface question-detail"
                data-selected={isSelected || undefined}
                data-current={activeQuestion === index || undefined}
                key={question.question_id || index}
              >
                <div className="review-question-heading">
                  <label className="check-label">
                    <input
                      type="checkbox"
                      aria-label={`Chọn câu ${index + 1} để duyệt`}
                      disabled={
                        completed ||
                        action.isPending ||
                        !validId(question.question_id) ||
                        !["PENDING", "APPROVED", "REJECTED"].includes(
                          question.status || "",
                        ) ||
                        !!editing
                      }
                      checked={isSelected}
                      onChange={(event) =>
                        setSelected((items) =>
                          event.target.checked
                            ? [...items, question.question_id!]
                            : items.filter(
                                (item) => item !== question.question_id,
                              ),
                        )
                      }
                    />
                    <span className="moderation-question-title">
                      <strong>Câu {index + 1}</strong>
                      {validId(question.question_id) && <span className="moderation-meta">#{question.question_id}</span>}
                    </span>
                  </label>
                  <div className="moderation-question-status">
                    <StatusBadge value={question.status} />
                    {!!questionWarnings.length && (
                      <Button type="button" className="moderation-match-pill" disabled={!validId(questionId)}
                        aria-label={`Xem đối sánh câu ${index + 1} (${questionWarnings.length})`}
                        onClick={() => {
                          if (validId(questionId)) setQuestionTool({ id: questionId, type: "matches" });
                        }}>
                        <AlertTriangle size={14} aria-hidden="true" />
                        {questionWarnings.length} đối sánh
                      </Button>
                    )}
                  </div>
                </div>
                <QuestionRejectionReason code={question.rejection_code} reason={question.rejection_reason} />
                <ReviewQuestionPreview question={question} pairedOptions markedAnswerLabel="Đề xuất" />
                {question.edit_log && (
                  <p className="academic-help">
                    Chỉnh sửa gần nhất:{" "}
                    {question.edit_log.actor_name ||
                      (question.edit_log.actor_type === "SYSTEM" ? "Hệ thống" : question.edit_log.actor_type === "LECTURER" ? "Giảng viên" : "Chưa rõ người chỉnh sửa")}
                    {question.edit_log.status === "PROPOSED" && " · Đã đề xuất"}
                  </p>
                )}
                <div className="x-review-question-actions moderation-question-footer">
                  <div className="moderation-tools" role="group" aria-label="Công cụ câu hỏi">
                    <Button type="button" className="moderation-compare" aria-label="Xem đối sánh"
                      disabled={!validId(questionId)}
                      onClick={() => {
                        if (validId(questionId)) setQuestionTool({ id: questionId, type: "matches" });
                      }}>
                      <Columns2 size={16} aria-hidden="true" /> Đối sánh
                    </Button>
                    {!completed && validId(question.question_id) && (
                      <Button
                        type="button"
                        variant="ghost" className="moderation-ai"
                        onClick={() =>
                          setQuestionTool({
                            id: question.question_id!,
                            type: "ai",
                          })
                        }
                      >
                        <Sparkles size={16} aria-hidden="true" /> Tinh chỉnh bằng AI
                      </Button>
                    )}
                    {!completed && (
                      <Button
                        type="button"
                        variant="ghost" className="moderation-edit"
                        aria-label={`Biên tập câu ${index + 1}`}
                        disabled={action.isPending || !!editing}
                        onClick={() => setEditing(question)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Biên tập
                      </Button>
                    )}
                  </div>
                  {!completed && validId(question.question_id) && ["PENDING", "APPROVED", "REJECTED"].includes(question.status || "") && <div className="moderation-verdicts" role="group" aria-label="Quyết định câu hỏi">
                    <Button className="moderation-approve" type="button" disabled={action.isPending || !!editing || question.status === "APPROVED"} onClick={() => ask("approve", question.question_id)}><Check size={16} /> Duyệt</Button>
                    <Button className="moderation-reject" type="button" disabled={action.isPending || !!editing || question.status === "REJECTED"} onClick={() => ask("reject", question.question_id)}><X size={16} /> Từ chối</Button>
                  </div>}
                </div>
              </article>
              );
            })}
          </div>
          </div>
          {id && questionTool?.type === "matches" && (
            <DuplicateMatches
              key={questionTool.id}
              readOnly={completed}
              canRetry={
                !completed &&
                review.items?.find(
                  (item) => item.question_id === questionTool.id,
                )?.can_retry_duplicate_check === true
              }
              sessionId={id}
              original={review.items?.find(item => item.question_id === questionTool.id)}
              warnings={matchWarnings}
              renderWarningEvidence={(warning, match, index) => (
                <WarningItem key={index} warning={warning} match={match} showMetadata={!validId(warning.similar_question_id)} />
              )}
              questionId={questionTool.id}
              onClose={() => setQuestionTool(undefined)}
            />
          )}
          {questionTool?.type === "ai" && review.items?.filter(
            (item) => item.question_id === questionTool.id,
          ).map(original => (
            <RefineQuestion
              key={questionTool.id}
              questionId={questionTool.id}
              original={original}
              onClose={() => setQuestionTool(undefined)}
              readOnly={completed}
              refreshReview={open.mutateAsync}
            />
          ))}
          {!review.items?.length && (
            <EmptyState
              title="Phiên chưa có câu hỏi để duyệt"
              description="Phiên này chưa có câu hỏi. Hãy quay lại danh sách phiên."
            />
          )}
          {!completed && review.items?.length && pending === 0 ? (
            <p className="notice notice-success">
              Không còn câu hỏi chờ xử lý. Chọn chốt phiên để khóa các quyết
              định.
            </p>
          ) : null}
          {!completed && !!review.items?.length && (
            <div id="moderation-decisions" ref={decisionBarRef} className="moderation-decisions">
              <div className="moderation-decision-layout">
                <p>
                  <strong>Đã chọn {selected.length} câu</strong> <span>· {pending} đang chờ</span>
                </p>
                <div className="moderation-batch-actions" role="group" aria-label="Quyết định hàng loạt">
                  <Button className="moderation-approve" disabled={!selected.length || action.isPending || !!editing} onClick={() => ask("approve")}>
                    <Check size={16} aria-hidden="true" /> Duyệt câu đã chọn
                  </Button>
                  <Button className="moderation-reject" disabled={!selected.length || action.isPending || !!editing} onClick={() => ask("reject")}>
                    <X size={16} aria-hidden="true" /> Từ chối câu đã chọn
                  </Button>
                </div>
                <Button className="moderation-finish" variant="primary" disabled={action.isPending || !!editing} onClick={() => ask("complete")}>
                  Chốt hoàn tất duyệt
                </Button>
              </div>
            </div>
          )}
          {editing && (
            <LecturerQuestionEditor
              key={editing.question_id}
              question={editing}
              subjectId={review.subject_id}
              onReload={async () => {
                const latest = await open.mutateAsync();
                const updated = latest.items?.find((item) => item.question_id === editing.question_id);
                if (latest.session_status === "RESOLVED" || updated?.status !== "PENDING") return false;
                setEditing(updated);
                return true;
              }}
              onCancel={() => setEditing(undefined)}
              onSaved={(updated) => {
                client.setQueryData<SessionDetailReviewResponse>(reviewKey, (current) =>
                  current
                    ? {
                        ...current,
                        items: current.items?.map((question) =>
                          question.question_id === updated.question_id
                            ? updated
                            : question,
                        ),
                      }
                    : current,
                );
                setSelected((items) =>
                  items.filter((id) => id !== updated.question_id),
                );
                setEditing(undefined);
              }}
            />
          )}
        </>
      )}
      {confirm === "reject" ? (
        <Modal className="moderation-dialog moderation-rejection-dialog" title={single === undefined ? "Từ chối các câu đã chọn?" : "Từ chối câu hỏi?"} onClose={() => setConfirm(undefined)} pending={action.isPending}>
          <div className="moderation-dialog-body moderation-reject-form">
            <p className="moderation-meta">Các câu bị từ chối sẽ không được đưa vào ngân hàng khi chốt phiên.</p>
            <SelectMenu variant="compact" ariaLabel="Mã lý do từ chối" value={rejectCode || ""}
              disabled={action.isPending} onChange={value => setRejectCode((value || undefined) as SessionQuestionReviewDto["rejection_code"])}
              options={[{ value: "", label: "Chọn lý do (tùy chọn)" }, ...Object.entries(rejectionLabels)
                .filter(([value]) => value !== "ERROR_REPORT_CONFIRMED" && value !== "AUTO_REJECTED_ON_COMPLETION")
                .map(([value, label]) => ({ value, label }))]} />
            <label>Lý do từ chối (tùy chọn)<textarea rows={2} maxLength={1000} value={rejectReason} disabled={action.isPending} onChange={event => setRejectReason(event.target.value)} /></label>
            {action.error && <ErrorNotice message={errorMessage(action.error)} />}
            <div className="inline-actions">
              <Button type="button" disabled={action.isPending} onClick={() => setConfirm(undefined)}>Hủy</Button>
              <Button type="button" className="moderation-reject" disabled={action.isPending}
                onClick={() => action.mutate({ kind: "reject", ids: single === undefined ? selected : [single], reason: rejectReason, code: rejectCode })}>
                {single === undefined ? "Xác nhận từ chối" : "Từ chối câu hỏi"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : confirm && (
        <ConfirmDialog
          title={
            confirm === "complete"
              ? "Chốt hoàn tất duyệt?"
              : single !== undefined ? "Phê duyệt câu hỏi?" : "Phê duyệt các câu đã chọn?"
          }
          description={
            confirm === "complete"
              ? "Các câu còn chờ sẽ tự động bị từ chối. Sau khi chốt, phiên sẽ đóng và tác giả nhận được thông báo. Hành động này không thể hoàn tác tại đây."
              : "Quyết định phê duyệt có hiệu lực với ngân hàng câu hỏi và điểm thưởng sau khi chốt phiên."
          }
          confirmLabel={
            confirm === "complete" ? "Chốt và từ chối câu còn chờ" : "Xác nhận"
          }
          pending={action.isPending}
          tone={confirm === "complete" ? "danger" : "warning"}
          error={action.isError ? errorMessage(action.error) : undefined}
          onClose={() => setConfirm(undefined)}
          onConfirm={() => action.mutate({ kind: confirm, ids: single === undefined ? selected : [single], reason, code: rejectionCode })}
        />
      )}
    </AcademicPage>
  );
}
function LecturerQuestionEditor({
  question,
  subjectId,
  onSaved,
  onReload,
  onCancel,
}: {
  question: SessionQuestionReviewDto;
  subjectId?: number;
  onReload: () => Promise<boolean>;
  onSaved: (question: SessionQuestionReviewDto) => void;
  onCancel: () => void;
}) {
  const [initialDraft] = useState<QuestionDraft>(() => ({
    ...emptyQuestion(),
    content: question.content || "",
    explanation: question.explanation || "",
    options:
      question.options?.map((option) => ({
        ...option,
        is_correct: option.is_correct ?? option.key === question.correct_answer,
      })) || [],
  }));
  const [draft, setDraft] = useState(initialDraft);
  const [topic, setTopic] = useState(
    question.topic_id ? String(question.topic_id) : "",
  );
  const topics = useQuery({
    queryKey: ["academic", "topics", subjectId],
    enabled: validId(subjectId),
    queryFn: ({ signal }) =>
      getAcademic<{ id: number; name: string; active?: boolean }[]>(
        `/subjects/${subjectId}/topics`,
        undefined,
        signal,
      ),
  });
  const topicChanged =
    topic !== (question.topic_id ? String(question.topic_id) : "");
  const [autoApprove, setAutoApprove] = useState(false);
  const discard = useDiscardConfirmation(JSON.stringify(draft) !== JSON.stringify(initialDraft) ||
    topic !== String(question.topic_id || "") || autoApprove, onCancel);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState("");
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () =>
      editQuestion(question.question_id!, {
        content: draft.content,
        options: draft.options,
        explanation: draft.explanation,
        auto_approve: autoApprove,
        ...(topicChanged
          ? topic
            ? { topic_id: Number(topic) }
            : { clear_topic: true }
          : {}),
      }),
    onSuccess: async (result) => {
      await refreshAcademic(client);
      onSaved({
        ...question,
        correct_answer: undefined,
        ...(topicChanged
          ? {
              topic_id: Number(topic) || null,
              topic_name: topics.data?.find((item) => item.id === Number(topic))
                ?.name,
            }
          : {}),
        content: draft.content,
        options: draft.options,
        explanation: draft.explanation,
        status: result?.status || (autoApprove ? "APPROVED" : question.status),
      });
    },
  });
  const conflict = isAxiosError(mutation.error) &&
    [409, 412].includes(mutation.error.response?.status ?? 0);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState("");
  async function reload() {
    setReloading(true);
    setReloadError("");
    try {
      if (await onReload()) mutation.reset();
      else setReloadError("Câu hỏi hiện không còn ở trạng thái chờ duyệt. Bản soạn vẫn được giữ.");
    } catch (error) {
      setReloadError(errorMessage(error));
    } finally {
      setReloading(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending || conflict || uploading) return;
    const message = validateQuestion(draft);
    setValidation(message);
    if (message) return;
    if (autoApprove) setConfirm(true);
    else mutation.mutate();
  }
  return (
    <TeachingDialog
      title={`Biên tập câu hỏi #${question.question_id}`}
      pending={mutation.isPending || uploading}
      onClose={discard.close}
      reviewClassName="moderation-editor-dialog"
    >
      <form
        className="lecturer-question-editor"
        onSubmit={submit}
        aria-label="Biên tập câu hỏi"
      >
        <div className="moderation-dialog-body moderation-editor-body">
          {subjectId && (
            <label className="lecturer-editor-topic">
              Chủ đề câu hỏi
              <SelectMenu
                variant="compact"
                ariaLabel="Chủ đề câu hỏi"
                value={topic}
                disabled={topics.isPending || topics.isError || mutation.isPending}
                onChange={setTopic}
                options={[
                  { value: "", label: "Chưa phân loại" },
                  ...(question.topic_id &&
                  !topics.data?.some((item) => item.id === question.topic_id && item.active !== false)
                    ? [{
                        value: String(question.topic_id),
                        label: question.topic_name || "Chủ đề hiện tại",
                      }]
                    : []),
                  ...(topics.data ?? [])
                    .filter((item) => item.active !== false)
                    .map((item) => ({ value: String(item.id), label: item.name })),
                ]}
              />
            </label>
          )}
          {topics.isError && (
            <QueryError error={topics.error} retry={() => void topics.refetch()} />
          )}
          <QuestionEditor
            compact
            reviewLayout
            value={draft}
            onChange={setDraft}
            onUploading={setUploading}
            disabled={mutation.isPending}
          />
          {validation && <ErrorNotice message={validation} />}
          {reloadError && <ErrorNotice message={reloadError} />}
          {conflict && !confirm && (
            <button type="button" className="button button-secondary" disabled={reloading}
              onClick={() => void reload()}>
              {reloading ? "Đang tải trạng thái…" : "Tải trạng thái mới và giữ bản soạn"}
            </button>
          )}
          {mutation.isError && !confirm && (
            <ErrorNotice message={errorMessage(mutation.error)} />
          )}
        </div>
        <div className="moderation-dialog-footer">
          <label className="check-label">
            <Checkbox
              checked={autoApprove}
              disabled={mutation.isPending || uploading}
              onCheckedChange={checked => setAutoApprove(checked === true)}
            />
            Tự động duyệt sau khi lưu
          </label>
          <div className="inline-actions">
            <Button
              type="button"
              disabled={mutation.isPending || uploading}
              onClick={discard.close}
            >
              Hủy biên tập
            </Button>
            <Button variant="primary"
              disabled={mutation.isPending || uploading || conflict || !validId(question.question_id)}
            >
              {mutation.isPending ? "Đang lưu…" : "Lưu câu hỏi"}
            </Button>
          </div>
        </div>
        {confirm && (
          <TeachingDialog title="Lưu và duyệt câu hỏi?" reviewClassName="moderation-rejection-dialog"
            pending={mutation.isPending} onClose={() => setConfirm(false)}>
            <div className="moderation-dialog-body">
              <p>Quyết định phê duyệt được ghi ngay sau khi lưu. Câu hỏi vào ngân hàng sau khi chốt phiên.</p>
              {mutation.isError && <ErrorNotice message={errorMessage(mutation.error)} />}
            </div>
            <div className="moderation-dialog-footer moderation-dialog-decisions">
              <Button type="button" disabled={mutation.isPending} onClick={() => setConfirm(false)}>Hủy</Button>
              <Button type="button" variant="primary" disabled={mutation.isPending}
                onClick={() => { if (!conflict) mutation.mutate(); }}>
                {mutation.isPending ? "Đang xử lý…" : "Lưu và duyệt"}
              </Button>
            </div>
          </TeachingDialog>
        )}
        {discard.dialog}
      </form>
    </TeachingDialog>
  );
}
