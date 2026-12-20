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
import { DiscussionToggle } from "../posts/DiscussionToggle";
import type { QuestionSearchResultDto } from "../social/types";
import { useBankSearch, useSubjects } from "./api";
import { AcademicPage, QuestionContent, questionStatus, sessionStatus, StatusBadge } from "./components";
import { QuestionSetRow } from "./QuestionSetRow";
import { QuestionInsights } from "./QuestionInsights";

const bankSessionStatus: Record<string, string> = sessionStatus;
const bankQuestionStatus: Record<string, string> = questionStatus;

export function BankPage() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") === "QUESTION" ? "QUESTION" : "SESSION";
  const term = params.get("query") || "";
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

  function closeQuestion() {
    setSelected(undefined);
    setInsights(false);
  }

  return (
    <AcademicPage
      title={selection ? "Chi tiết câu hỏi" : undefined}
      onBack={selection ? closeQuestion : undefined}
      tabsOnly={!selection}
    >
      {!selection && (
        <>
          <div className="x-academic-toolbar">
            <SearchForm
              compact
              label="Tìm câu hỏi hoặc bộ câu hỏi"
              value={draft}
              onChange={setDraft}
              onSubmit={submit}
              placeholder="Tìm câu hỏi hoặc bộ"
            />
            <Link className="button button-primary" to="/submissions/new">
              <Plus size={16} aria-hidden="true" />
              Đóng góp
            </Link>
            <div className="x-academic-filter-group" role="group" aria-label="Loại nội dung học tập">
              {([
                { value: "SESSION", label: "Bộ câu hỏi" },
                { value: "QUESTION", label: "Câu hỏi" },
              ] as const).map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="x-academic-filter-pill"
                  aria-pressed={value === type}
                  onClick={() => setParams({ type: value, ...(term ? { query: term } : {}) })}
                >
                  {label}
                </button>
              ))}
            </div>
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
              <span className="x-post-meta">· {selected.difficulty}</span>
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
          <div className="x-post-list">
            {items.map((item, index) =>
              item.type === "SESSION" && item.session ? (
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
              ) : item.type === "QUESTION" && item.question ? (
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
                    onClick: () => {
                      setSelected(item.question);
                      setInsights(false);
                    },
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
