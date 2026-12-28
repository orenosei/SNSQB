import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { BookOpen, Flag, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "../../components/teaching/ui/button";
import { SearchForm } from "../../components/SearchForm";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import {
  EmptyState,
  QueryError,
} from "../../components/SocialFeedback";
import { OverflowActions } from "../../components/ui/OverflowActions";
import { TabBar } from "../../components/ui/TabBar";
import { MyErrorReports } from "./ErrorReportReview";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { useProfile } from "../profile/api";
import type { SubmissionSessionSummaryDto } from "./types";
import {
  useSubmissions,
  useSubjects,
  useSubmission,
  deleteSubmission,
  refreshAcademic,
} from "./api";
import { AcademicPage, QuestionContent, QuestionRejectionReason, StatusBadge, SubjectSelect } from "./components";
import { LearningSessionStatus } from "./LearningSessionStatus";
import { LearningPagination, useLearningPage } from "./LearningPagination";
import { LearningQuestionSetCard, LearningSetSkeletons } from "./LearningQuestionSetCard";
import { SubmissionOverview, SubmissionQuestionIndex, SubmissionQuestions } from "./SubmissionReviewContent";
import { QuestionSetRow } from "./QuestionSetRow";
import { CommentSection } from "../posts/Comments";
import { DiscussionToggle } from "../posts/DiscussionToggle";
export { SubmissionEditorPage } from "./SubmissionEditorPage";

function submissionContext(session: SubmissionSessionSummaryDto) {
  return [
    session.class_code ? `Lớp ${session.class_code}` : undefined,
    session.semester_name ? `Học kỳ ${session.semester_name}` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SubmissionsPage() {
  const student = useProfile().data?.role === "STUDENT";
  const [params] = useSearchParams();
  const reports = student && params.get("tab") === "error-reports";
  const collections = new URLSearchParams(params);
  collections.delete("tab");
  const reportsParams = new URLSearchParams(collections);
  reportsParams.delete("page");
  reportsParams.set("tab", "error-reports");
  return (
    <AcademicPage tabsOnly className={student ? "learning-set-page learning-submissions" : undefined}>
      {student && (
        <div className="learning-subnav learning-contribution-nav">
          <TabBar variant="pill" ariaLabel="Đóng góp của tôi" activeId={reports ? "reports" : "collections"} tabs={[
            { id: "collections", label: "Bộ câu hỏi", icon: <BookOpen size={16} aria-hidden="true" />, to: collections.size ? `/submissions?${collections}` : "/submissions" },
            { id: "reports", label: "Báo lỗi của tôi", icon: <Flag size={16} aria-hidden="true" />, to: `/submissions?${reportsParams}` },
          ]} />
        </div>
      )}
      {reports ? <div className="learning-contribution-reports"><MyErrorReports /></div> : <SubmissionCollections student={student} />}
    </AcademicPage>
  );
}

function SubmissionCollections({ student }: { student: boolean }) {
  const [params, setParams] = useSearchParams();
  const subject = params.get("subject") || "";
  const status = params.get("status") || "";
  const q = (params.get("q") || "").trim().slice(0, 200);
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  const subjects = useSubjects();
  const query = useSubmissions(
    routeId(subject),
    ["PENDING", "REVIEWING", "RESOLVED"].includes(status) ? status : undefined,
    true,
    q || undefined,
  );
  const paging = useLearningPage(query.data?.pages);
  const items = paging.page?.contents ?? [];
  const seen = new Set<number>();
  const visibleItems = student ? items.filter((item) => {
    if (!validId(item.session_id)) return true;
    if (seen.has(item.session_id)) return false;
    seen.add(item.session_id);
    return true;
  }) : items;
  const backTo = params.size ? `/submissions?${params}` : "/submissions";

  function submitSearch(value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    setParams(next);
  }

  return (
    <>
      <div ref={paging.top} className="learning-page-anchor" />
      <section className={student ? "learning-filter-panel" : undefined} aria-label="Lọc bộ câu hỏi đã đóng góp">
      <div className={student ? "x-academic-toolbar learning-practice-toolbar" : "x-academic-toolbar"}>
        {student && <SearchForm compact searchInput maxLength={200} label="Tìm bộ câu hỏi đã đóng góp"
          placeholder="Tên bộ hoặc môn học" value={draft} onChange={setDraft}
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch(draft);
          }} />}
        <SubjectSelect
          compact
          selectVariant={student ? "compact" : undefined}
          subjects={subjects.data}
          value={subject}
          onChange={(value) =>
            setParams({
              ...(value ? { subject: value } : {}),
              ...(status ? { status } : {}),
              ...(q ? { q } : {}),
            })
          }
        />
        <div className="x-academic-filter">
          <SelectMenu
            variant={student ? "compact" : "pill"}
            ariaLabel="Trạng thái"
            value={status}
            onChange={(value) =>
              setParams({
                ...(subject ? { subject } : {}),
                ...(value ? { status: value } : {}),
                ...(q ? { q } : {}),
              })
            }
            options={[
              { value: "", label: "Tất cả trạng thái" },
              { value: "PENDING", label: "Chờ duyệt" },
              { value: "REVIEWING", label: "Đang duyệt" },
              { value: "RESOLVED", label: "Đã xử lý" },
            ]}
          />
        </div>
        {!student && <Link className="button button-primary" to="/submissions/new">
          <Plus size={17} aria-hidden="true" />
          Tạo bộ câu hỏi
        </Link>}
      </div>
      </section>
      {!student && <form key={q} className="academic-filters" onSubmit={(event) => {
        event.preventDefault();
        submitSearch(String(new FormData(event.currentTarget).get("q") || ""));
      }}>
        <label className="field">Tìm phiên của mình
          <input type="search" name="q" maxLength={200} defaultValue={q} />
        </label>
        <button type="submit" className="button button-secondary">Tìm phiên</button>
      </form>}
      {subjects.error && (
        <QueryError
          error={subjects.error}
          retry={() => void subjects.refetch()}
        />
      )}
      {query.isPending ? (
        <LearningSetSkeletons label="Đang tải bộ câu hỏi…" list />
      ) : (
        <>
          {!items.length && !query.isError && (
            <EmptyState title="Chưa có bộ câu hỏi phù hợp" />
          )}
          <div className={student ? "learning-contribution-list" : "x-post-list"}>
            {visibleItems.map((session, index) => student ? (
              <LearningQuestionSetCard key={validId(session.session_id) ? session.session_id : `submission-${index}`}
                backTo={backTo} submission set={{
                  id: session.session_id,
                  title: session.title,
                  description: session.content,
                  subjectCode: session.subject_code,
                  subjectName: session.subject_name,
                  questionCount: session.question_counts,
                  approvedCount: session.approved_question_count,
                  status: session.status,
                  context: submissionContext(session),
                  createdAt: session.created_at,
                }} />
            ) : (
              <QuestionSetRow
                key={session.session_id || index}
                title={session.title || "Bộ câu hỏi"}
                description={session.content}
                subject={session.subject_name}
                questionCount={session.question_counts}
                metadata={[submissionContext(session), <StatusBadge value={session.status} inline />, formatTime(session.created_at)]}
                action={validId(session.session_id) ? {
                  to: `/submissions/${session.session_id}`,
                  backTo,
                  label: "Xem bộ câu hỏi",
                } : undefined}
              />
            ))}
          </div>
          {query.isError && (
            <QueryError
              error={query.error}
              retry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
            />
          )}
          <LearningPagination {...paging} hasNext={!!query.hasNextPage} busy={query.isFetching}
            load={() => query.fetchNextPage()} />
        </>
      )}
      {!student && <p className="academic-help">
        Chỉ bộ câu hỏi đang chờ duyệt mới được chỉnh sửa hoặc xóa.
      </p>}
    </>
  );
}
export function SubmissionDetailPage() {
  const student = useProfile().data?.role === "STUDENT";
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const backTo = useBackTarget("/submissions");
  const query = useSubmission(id);
  const context = query.data ? submissionContext(query.data) : "";
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () => deleteSubmission(id!),
    onSuccess: async () => {
      setConfirm(false);
      navigate(backTo, { replace: true });
      await refreshAcademic(client);
    },
  });
  if (!id)
    return (
      <AcademicPage backTo={backTo}>
        <ErrorNotice message="Mã bộ câu hỏi không hợp lệ." />
      </AcademicPage>
    );
  const data = query.data;
  const hasRejectedQuestion = data?.questions?.some(question => question.status === "REJECTED");
  const personalPractice = data?.status === "PENDING" || data?.status === "REVIEWING" || hasRejectedQuestion;
  const actions = data && (
    <div className="x-submission-actions">
      {student && data.status && <LearningSessionStatus value={data.status} />}
      <Button asChild variant={student && personalPractice ? "secondary" : "primary"}>
        <Link to={`/practice/${id}`} state={{ backTo: `/submissions/${id}` }}>
          {student && personalPractice ? "Luyện tập cá nhân" : "Mở luyện tập"}
        </Link>
      </Button>
      {data.status === "PENDING" && (
        <OverflowActions label="Tùy chọn bộ câu hỏi">
          {(close) => (
            <>
              <Link to={`/submissions/${id}/edit`} onClick={close}>
                <Pencil size={16} aria-hidden="true" />
                Chỉnh sửa bộ câu hỏi
              </Link>
              <button
                type="button"
                className="x-overflow-danger"
                onClick={() => {
                  close();
                  mutation.reset();
                  setConfirm(true);
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
                Xóa bộ câu hỏi
              </button>
            </>
          )}
        </OverflowActions>
      )}
    </div>
  );
  return (
    <AcademicPage
      title={student && data?.title ? data.title : "Chi tiết bộ câu hỏi"}
      subtitle={student ? [data?.subject_code, data?.subject_name].filter(Boolean).join(" · ") || undefined : undefined}
      backTo={backTo}
      className={student ? "learning-submission-detail" : undefined}
      rightAction={student ? actions : undefined}
      learningPanel={student && data ? <SubmissionQuestionIndex key={id} questions={data.questions} /> : undefined}
    >
      {query.isPending ? (
        <Loading />
      ) : query.error || !query.data ? (
        <QueryError error={query.error} retry={() => void query.refetch()} />
      ) : student ? (
        <>
          <SubmissionOverview submission={query.data} personalPractice={personalPractice === true} />
          <SubmissionQuestions questions={query.data.questions} />
        </>
      ) : (
        <>
          <div className="academic-heading">
            <div>
              <p className="eyebrow text-brand">{query.data.subject_name}</p>
              <h2>{query.data.title || "Bộ câu hỏi"}</h2>
            </div>
            {actions}
          </div>
          <div className="surface submission-summary">
            {query.data.content?.trim() && query.data.content.trim() !== query.data.title?.trim() && <p>{query.data.content}</p>}
            <p className="muted text-sm">
              {context && <>{context} · </>}
              <StatusBadge value={query.data.status} inline />
            </p>
            <p className="muted text-sm">
              {query.data.reviewed_by_lecturer
                ? `Giảng viên duyệt: ${query.data.reviewed_by_lecturer}`
                : "Chưa có thông tin người duyệt"}{" "}
              · {formatTime(query.data.created_at)}
            </p>
            {query.data.status !== "PENDING" && (
              <p className="academic-help">
                Bộ câu hỏi không ở trạng thái chờ duyệt hoặc chưa có thông tin
                trạng thái. Chỉnh sửa và xóa hiện không khả dụng.
              </p>
            )}
          </div>
          <div className="question-stack">
            {query.data.questions?.map((question, index) => (
              <article
                className="surface question-detail"
                key={question.question_id || index}
              >
                <div className="section-title">
                  <h2>Câu {index + 1}</h2>
                  <span className="muted text-sm">
                    {question.source === "LLM"
                      ? "Do AI tạo"
                      : question.source === "HOMO_SAPIENS"
                        ? "Tự biên soạn"
                        : "Chưa có nguồn"}
                    {question.confidence_score !== undefined
                      ? ` · Tự tin ${question.confidence_score}/4`
                      : ""}
                  </span>
                </div>
                <QuestionRejectionReason code={question.rejection_code} reason={question.rejection_reason} />
                <QuestionContent
                  content={question.content}
                  images={question.image_urls}
                  options={question.options}
                  reveal
                />
                {question.explanation && (
                  <div className="answer-feedback">
                    <strong>Lời giải do tác giả cung cấp</strong>
                    <p>{question.explanation}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {query.data && (student ? (
        <div className="learning-submission-discussion">
          <CommentSection postId={id} targetType="SESSION" collapsible />
        </div>
      ) : <DiscussionToggle id={id} type="SESSION" />)}
      {confirm && (
        <ConfirmDialog
          title="Xóa bộ câu hỏi?"
          description="Toàn bộ phiên đề xuất, câu hỏi và ảnh liên quan sẽ bị xóa. Chỉ bộ đang chờ duyệt mới được phép xóa."
          confirmLabel="Xóa bộ câu hỏi"
          pending={mutation.isPending}
          error={mutation.isError ? errorMessage(mutation.error) : undefined}
          onClose={() => setConfirm(false)}
          onConfirm={() => mutation.mutate()}
        />
      )}
    </AcademicPage>
  );
}
