import { useLiveSearch } from "../../lib/useLiveSearch";
import { searchItems } from "../search/api";
import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { SearchForm } from "../../components/SearchForm";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import { DiscussionToggle } from "../posts/DiscussionToggle";
import type { QuestionSearchResultDto } from "../social/types";
import { useBankSearch, useSubjects } from "./api";
import { AcademicPage, QuestionContent, questionStatus, sessionStatus, StatusBadge } from "./components";
import { LearningQuestionSetCard } from "./LearningQuestionSetCard";
import { PracticeModeNav } from "./PracticeModeNav";
import { QuestionSetRow } from "./QuestionSetRow";
import { QuestionInsights } from "./QuestionInsights";

const bankSessionStatus: Record<string, string> = sessionStatus;
const bankQuestionStatus: Record<string, string> = questionStatus;

const difficultyLabels = { EASY: "Dễ", MEDIUM: "Trung bình", HARD: "Khó", UNCLASSIFIED: "Chưa phân loại" };
const ratingFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

function LearningQuestionRow({ question, backTo, onOpen }: {
  question: QuestionSearchResultDto;
  backTo: string;
  onOpen: () => void;
}) {
  const difficulty = question.difficulty && difficultyLabels[question.difficulty];
  const rating = typeof question.avg_rating === "number" && Number.isFinite(question.avg_rating)
    && question.rating_count !== 0
    ? `${ratingFormat.format(question.avg_rating)}/4${question.rating_count ? ` (${question.rating_count} đánh giá)` : ""}`
    : undefined;
  const metadata = [question.subject_name, question.topic_name, difficulty, rating].filter(Boolean);
  const canPractice = validId(question.session_id) && validId(question.question_id)
    && !question.confirmed_error && question.status !== "PENDING" && question.status !== "REJECTED";

  return (
    <article className="learning-question-row">
      {(metadata.length > 0 || question.confirmed_error || question.status) && (
        <div className="learning-question-meta">
          {metadata.length > 0 && <span className="learning-list-meta">{metadata.join(" · ")}</span>}
          {question.confirmed_error ? <span className="learning-list-meta">Đã thu hồi do sai sót</span>
            : question.status && <StatusBadge value={question.status} inline />}
        </div>
      )}
      <QuestionContent content={question.content} images={question.image_urls} />
      <div className="learning-question-actions">
        {canPractice && (
          <Link className="text-button" to={`/practice/${question.session_id}?question_id=${question.question_id}`} state={{ backTo }}>
            Luyện tập câu hỏi
          </Link>
        )}
        <button type="button" className="text-button" onClick={onOpen}>Xem chi tiết câu hỏi</button>
      </div>
    </article>
  );
}

export function BankPage() {
  const student = useProfile().data?.role === "STUDENT";
  const [params, setParams] = useSearchParams();
  const type = params.get("type") === "QUESTION" ? "QUESTION" : "SESSION";
  const term = params.get("query") || "";
  const liveSearch = useLiveSearch(term, value => {
    setSelected(undefined);
    setInsights(false);
    setParams({ type, ...(value ? { query: value } : {}) }, { replace: true, state: { preserveMainFocus: true } });
  });
  const [draft, setDraft] = useState(term);
  const [selection, setSelected] = useState<QuestionSearchResultDto>();
  const [insights, setInsights] = useState(false);

  useEffect(() => setDraft(term), [term]);
  useEffect(() => {
    setSelected(undefined);
    setInsights(false);
  }, [term, type]);

  const query = useBankSearch(term, type);
  const subjects = useSubjects();
  const items = searchItems(query.data?.pages);
  const selected = selection && (query.isSuccess && validId(selection.question_id)
    ? items.find(item => item.question?.question_id === selection.question_id)?.question
    : selection);
  const backToBank = params.size ? `/question-bank?${params}` : "/question-bank";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSelected(undefined);
    setInsights(false);
    setParams({ type, ...(draft.trim() ? { query: draft.trim() } : {}) });
  }

  function openQuestion(question: QuestionSearchResultDto | undefined) {
    setSelected(question);
    setInsights(false);
  }

  function closeQuestion() {
    setSelected(undefined);
    setInsights(false);
  }

  return (
    <AcademicPage
      title={selection ? "Chi tiết câu hỏi" : undefined}
      onBack={selection ? closeQuestion : undefined}
      tabsOnly={!selection}
      className={student ? (!selection ? "learning-set-page learning-bank" : "learning-bank-detail") : undefined}
    >
      {!selection && (
        <>
          {student && <PracticeModeNav mode={type === "QUESTION" ? "questions" : "bank-sets"} term={term} />}
          <div className={student ? "x-academic-toolbar learning-practice-toolbar" : "x-academic-toolbar"}>
            <SearchForm
              compact
              searchInput={student}
              label={student ? (type === "QUESTION" ? "Tìm câu hỏi" : "Tìm bộ câu hỏi") : "Tìm câu hỏi hoặc bộ câu hỏi"}
              value={draft}
              onChange={value => { setDraft(value); liveSearch(value); }}
              onSubmit={submit}
              placeholder={student ? (type === "QUESTION" ? "Tìm nội dung câu hỏi" : "Tìm bộ câu hỏi trong ngân hàng") : "Tìm câu hỏi hoặc bộ"}
            />
            {!student && <Link className="button button-primary" to="/submissions/new">
              <Plus size={16} aria-hidden="true" />
              Đóng góp
            </Link>}
            {!student && <div className="x-academic-filter-group" role="group" aria-label="Loại nội dung học tập">
              {([
                { value: "SESSION", label: "Bộ câu hỏi" },
                { value: "QUESTION", label: "Câu hỏi" },
              ] as const).map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="x-academic-filter-pill"
                  aria-pressed={value === type}
                  onClick={() => setParams({ type: value })}
                >
                  {label}
                </button>
              ))}
            </div>}
          </div>
        </>
      )}

      {selected ? (
        <section
          className="x-bank-detail"
          aria-label="Chi tiết câu hỏi"
        >
          <div className="x-bank-detail-header">
            <h2>
              Câu hỏi {selected.question_code || `#${selected.question_id}`}
            </h2>
          </div>
          <div className="x-bank-tags">
            <StatusBadge value={selected.status} />
            {selected.confirmed_error && <span>Đã thu hồi do sai sót</span>}
            {selected.subject_name && (
              <span className="x-subject-pill">{selected.subject_name}</span>
            )}
            {selected.topic_name && (
              <span className="x-post-meta">{selected.topic_name}</span>
            )}
            {selected.difficulty && (
              <span className="x-post-meta">· {student ? difficultyLabels[selected.difficulty] : selected.difficulty}</span>
            )}
          </div>
          <QuestionContent
            content={selected.content}
            images={selected.image_urls}
            options={selected.options}
          />
          {selected.explanation && (
            <div className="x-lecturer-note">
              <div className="x-lecturer-note-title">
                <BookOpen size={14} />
                <span>Giải thích được công bố</span>
              </div>
              <p>{selected.explanation}</p>
            </div>
          )}
          {validId(selected.question_id) && (
            <div>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setInsights(!insights)}
              >
                {insights ? "Ẩn thống kê & đánh giá" : "Xem thống kê & đánh giá"}
              </button>
            </div>
          )}
          {insights && validId(selected.question_id) && (
            <QuestionInsights questionId={selected.question_id} withdrawn={selected.confirmed_error} />
          )}
          {validId(selected.question_id) && (
            <DiscussionToggle
              key={selected.question_id}
              id={selected.question_id}
              type="QUESTION"
            />
          )}
        </section>
      ) : selection ? (
        <EmptyState title="Câu hỏi không còn trong kết quả hiện tại" />
      ) : query.isPending ? (
        <Loading label="Đang tải ngân hàng câu hỏi…" />
      ) : (
        <>
          {!items.length && !query.isError && (
            <EmptyState title="Chưa có kết quả phù hợp" />
          )}
          <div className={student ? (type === "SESSION" ? "learning-set-grid" : "learning-question-list") : "x-post-list"}>
            {items.map((item, index) =>
              item.type === "SESSION" && item.session ? student ? (
                <LearningQuestionSetCard key={item.session.session_id || index}
                  ready={item.session.status === "RESOLVED"} backTo={backToBank} set={{
                    id: item.session.session_id,
                    code: item.session.session_code,
                    title: item.session.title,
                    description: item.session.content,
                    subjectCode: subjects.data?.find(subject => subject.subject_id === item.session?.subject_id)?.code,
                    subjectName: item.session.subject_name,
                    questionCount: item.session.question_count,
                    status: item.session.status,
                    createdAt: item.session.created_at,
                    reactions: item.session.react_count,
                    comments: item.session.comment_count,
                  }} />
              ) : (
                <QuestionSetRow
                  key={item.session.session_id || index}
                  title={item.session.title || "Bộ câu hỏi chưa có tiêu đề"}
                  description={item.session.content}
                  subject={item.session.subject_name}
                  questionCount={item.session.question_count}
                  metadata={[
                    item.session.status && item.session.status !== "RESOLVED"
                      ? bankSessionStatus[item.session.status] || item.session.status
                      : undefined,
                  ]}
                  action={validId(item.session.session_id) ? {
                    to: `/practice/${item.session.session_id}`,
                    backTo: backToBank,
                    label: "Mở bộ & luyện tập",
                  } : undefined}
                />
              ) : item.type === "QUESTION" && item.question ? student ? (
                <LearningQuestionRow key={item.question.question_id || index} question={item.question}
                  backTo={backToBank} onOpen={() => openQuestion(item.question)} />
              ) : (
                <QuestionSetRow
                  key={item.question.question_id || index}
                  kind="question"
                  title={item.question.content || "Câu hỏi"}
                  subject={item.question.subject_name}
                  metadata={[
                    item.question.confirmed_error ? "Đã thu hồi do sai sót" : undefined,
                    item.question.topic_name,
                    item.question.question_code,
                    item.question.status ? bankQuestionStatus[item.question.status] || item.question.status : undefined,
                  ]}
                  action={{
                    label: "Xem chi tiết câu hỏi",
                    onClick: () => openQuestion(item.question),
                  }}
                />
              ) : null,
            )}
          </div>
          {query.isError && (
            <QueryError
              error={query.error}
              retry={() => void query.refetch()}
            />
          )}
          <LoadMore
            hasNext={!!query.hasNextPage}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </>
      )}

      {!selection && (
        <section className="x-bank-subjects x-bank-subjects-mobile">
          <div className="x-bank-subjects-head">
            <h2>Danh mục môn học</h2>
            <span className="x-post-meta">{subjects.data?.length ?? "—"} môn học</span>
          </div>
          {subjects.isPending ? (
            <Loading label="Đang tải môn học…" />
          ) : subjects.error ? (
            <QueryError
              error={subjects.error}
              retry={() => void subjects.refetch()}
            />
          ) : !subjects.data?.length ? (
            <EmptyState title="Chưa có môn học" />
          ) : (
            <div className="x-chip-wrap">
              {subjects.data.map((subject) => (
                <Link
                  to={`/practice-catalog?subject=${subject.subject_id}`}
                  state={{ backTo: backToBank }}
                  className="x-chip"
                  key={subject.subject_id}
                >
                  <BookOpen size={14} />
                  <span>{subject.code ? `${subject.code} · ` : ""}{subject.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </AcademicPage>
  );
}
