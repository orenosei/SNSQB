import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleCheck, CircleMinus, CircleX, RefreshCw, X } from "lucide-react";
import axios from "axios";
import { imageUrl } from "../../components/Avatar";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { errorMessage } from "../../lib/api";
import { routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { AcademicPage, QuestionContent } from "./components";
import { LearningLayout } from "./LearningLayout";
import { answerQuestion, practiceKey, requireResult, usePractice } from "./api";
import type {
  AnswerQuestionResponse,
  PracticeQuestionDto,
  SessionQuestionsResponse,
} from "./types";
import { useProfile } from "../profile/api";
import { QuestionInsights } from "./QuestionInsights";

interface SavedAnswer {
  selected: string[];
  response: AnswerQuestionResponse;
  updatedAt?: string;
}
type SavedAnswers = Record<number, SavedAnswer>;
function answerResult(question: PracticeQuestionDto, answer?: SavedAnswer) {
  return answer?.response.is_correct ?? question.hidden_fields?.was_correct;
}

function AnswerFeedback({
  question,
  answer,
  showStatus = true,
}: {
  question: PracticeQuestionDto;
  answer?: SavedAnswer;
  showStatus?: boolean;
}) {
  const correct = answerResult(question, answer);
  const fields = question.hidden_fields;
  const choices = answer?.selected ?? fields?.selected_options?.map(option => option.key || option.text).filter(Boolean);
  const solution = answer?.response.correct_answer || fields?.correct_answer;
  const explanation = answer?.response.explanation || fields?.explanation;
  const canMarkOptions = !fields?.question_updated_since_answer || !!answer;
  const { correctKeys, chosenKeys } = reviewAnswers(question, answer);
  return (
    <div
      className={`answer-feedback ${correct === true ? "answer-correct" : correct === false ? "answer-incorrect" : ""}`}
      role="status"
    >
      {showStatus && <strong className="learning-feedback-status">
        {correct === true ? <Check size={18} aria-hidden="true" /> : correct === false ? <X size={18} aria-hidden="true" /> : null}
        {correct === true ? "Chính xác!" : correct === false ? "Chưa chính xác." : "Bạn đã trả lời câu hỏi này."}
      </strong>}
      {(!canMarkOptions || !chosenKeys?.every(key => question.options?.some(option => option.key === key))) && choices?.length ? <p>Bạn đã chọn {choices.join(", ")}</p> : null}
      {correct == null && !choices?.length && <p>Chưa có chi tiết kết quả của lượt trước.</p>}
      {fields?.question_updated_since_answer && !answer && <p>Câu hỏi đã thay đổi kể từ lần trả lời này.</p>}
      {!correctKeys && solution && <p>Đáp án đúng: <strong>{solution}</strong></p>}
      {explanation && <section className="answer-explanation" aria-label="Giải thích đáp án">
        <h3 className="learning-result-heading">Giải thích đáp án</h3>
        <p>{explanation}</p>
      </section>}
    </div>
  );
}
export function PracticePage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const [params] = useSearchParams();
  const initialQuestionId = routeId(params.get("question_id") ?? undefined);
  const backTo = useBackTarget("/practice-catalog", ["/question-bank", "/search", "/submissions", /^\/submissions\/\d+$/]);
  if (!id) return <AcademicPage backTo={backTo}><ErrorNotice message="Mã bộ câu hỏi không hợp lệ." /></AcademicPage>;
  return <PracticeSession key={`${id}:${initialQuestionId ?? ""}`} id={id} initialQuestionId={initialQuestionId} backTo={backTo} />;
}

function PracticeSession({ id, initialQuestionId, backTo }: { id: number; initialQuestionId?: number; backTo: string }) {
  const student = useProfile().data?.role === "STUDENT";
  const taskStart = useRef<HTMLElement>(null);
  const resultsStart = useRef<HTMLElement>(null);
  const [indexOpen, setIndexOpen] = useState(() => window.matchMedia("(min-width: 64rem)").matches);
  const query = usePractice(id);
  const client = useQueryClient();
  const answerKey = ["academic", "answers", id] as const;
  const [answers, setAnswers] = useState<SavedAnswers>(
    () => client.getQueryData<SavedAnswers>(answerKey) || {},
  );
  const [position, setIndex] = useState<number>();
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState(false);
  useLayoutEffect(() => {
    if (!results) return;
    resultsStart.current?.focus({ preventScroll: true });
    resultsStart.current?.scrollIntoView({ block: "start" });
  }, [results]);
  const [validation, setValidation] = useState("");
  const [reloadRequired, setReloadRequired] = useState(new Set<number>());
  const questions = query.data?.questions || [];
  const index = position ?? (initialQuestionId === undefined ? 0
    : Math.max(0, questions.findIndex((item) => item.question_id === initialQuestionId)));
  const question =
    questions[Math.min(index, Math.max(0, questions.length - 1))];
  const mutation = useMutation({
    mutationFn: async ({
      questionId,
      options,
      updatedAt,
    }: {
      questionId: number;
      options: string[];
      updatedAt?: string;
    }) =>
      requireResult(
        await answerQuestion(questionId, {
          selected_options: options,
          ...(updatedAt ? { question_updated_at: updatedAt } : {}),
        }),
      ),
    onSuccess: (response, variables) => {
      const saved = {
        selected: variables.options,
        response,
        updatedAt: variables.updatedAt,
      };
      setAnswers((current) => {
        const updated = { ...current, [variables.questionId]: saved };
        client.setQueryData(answerKey, updated);
        return updated;
      });
      client.setQueryData<SessionQuestionsResponse>(
        practiceKey(id),
        (current) =>
          current
            ? {
                ...current,
                questions: current.questions?.map((item) =>
                  item.question_id === variables.questionId
                    ? {
                        ...item,
                        my_interaction: {
                          ...item.my_interaction,
                          answered: true,
                        },
                        hidden_fields: {
                          correct_answer: response.correct_answer,
                          explanation: response.explanation,
                        },
                      }
                    : item,
                ),
              }
            : current,
      );
      void client.invalidateQueries({
        queryKey: ["academic", "stats", variables.questionId],
      });
    },
    onError: (_error, variables) => {
      setReloadRequired(
        (current) => new Set([...current, variables.questionId]),
      );
    },
  });
  function move(position: number) {
    if (mutation.isPending) return;
    setIndex(position);
    setSelected([]);
    setValidation("");
    mutation.reset();
  }
  async function reload() {
    const result = await query.refetch();
    if (!result.isError) {
      setSelected([]);
      setValidation("");
      mutation.reset();
      setReloadRequired(new Set());
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (
      !validId(question?.question_id) ||
      mutation.isPending ||
      question.confirmed_error ||
      question.my_interaction?.answered ||
      reloadRequired.has(question.question_id)
    )
      return;
    if (!selected.length) {
      setValidation("Hãy chọn ít nhất một phương án trước khi gửi.");
      return;
    }
    setValidation("");
    mutation.mutate({
      questionId: question.question_id,
      options: [...selected],
      updatedAt: question.updated_at,
    });
  }
  if (query.isPending || query.error || !query.data || !questions.length) {
    return (
      <AcademicPage backTo={backTo} className="learning-practice-workspace">
        {query.isPending ? <Loading label="Đang mở bộ câu hỏi luyện tập…" />
          : query.error || !query.data ? <QueryError error={query.error} retry={() => void query.refetch()} />
          : <EmptyState title="Bộ câu hỏi chưa có câu luyện tập"
            description="Hãy chọn một bộ khác hoặc quay lại sau khi các câu hỏi được duyệt." />}
      </AcademicPage>
    );
  }

  const completed = questions.filter(item => item.my_interaction?.answered).length;
  const saved = (item: PracticeQuestionDto) =>
    validId(item.question_id) && answers[item.question_id]?.updatedAt === item.updated_at
      ? answers[item.question_id] : undefined;
  const graded = questions.map(item => item.my_interaction?.answered ? answerResult(item, saved(item)) : undefined);
  const correctCount = graded.filter(value => value === true).length;
  const incorrectCount = graded.filter(value => value === false).length;

  function jump(next: number) {
    if (mutation.isPending) return;
    move(next);
    if (!results) {
      taskStart.current?.focus({ preventScroll: true });
      taskStart.current?.scrollIntoView({ block: "start" });
    }
  }

  const finalAnswered = index === questions.length - 1 && !!question?.my_interaction?.answered;
  const panel = (
    <div className="learning-practice-panel">
      {!results && <>
        <p className="learning-review-ratio"><strong>{completed}/{questions.length}</strong> câu đã trả lời</p>
        <progress value={completed} max={questions.length} aria-label="Tiến độ trả lời" />
      </>}
      <details className="learning-practice-index" open={indexOpen} onToggle={event => setIndexOpen(event.currentTarget.open)}>
        <summary>Mục lục câu hỏi <ChevronDown size={16} aria-hidden="true" /></summary>
        <nav className="learning-review-index" aria-label="Chuyển câu hỏi">
        <div className="learning-question-index-links">
          {questions.map((item, order) => {
            const state = graded[order] === true ? "correct" : graded[order] === false ? "incorrect"
              : item.my_interaction?.answered ? "answered" : undefined;
            const label = `Câu ${order + 1} · ${state === "correct" ? "Đúng" : state === "incorrect" ? "Sai" : state === "answered" ? "Đã trả lời" : "Chưa trả lời"}`;
            const Icon = state === "correct" ? Check : state === "incorrect" ? X : state === "answered" ? CircleMinus : undefined;
            return (
              <button key={item.question_id ?? order} type="button" title={label} aria-label={label}
                aria-current={!results && index === order ? "step" : undefined}
                data-practice-state={state} disabled={mutation.isPending} onClick={() => {
                  jump(order);
                  setResults(false);
                }}>
                {order + 1}{Icon && <Icon size={13} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        </nav>
      </details>
      {(results || !finalAnswered) && <button type="button" className="button button-secondary" disabled={mutation.isPending}
        onClick={() => setResults(!results)}>
          {results ? <ArrowLeft size={16} aria-hidden="true" /> : null}
          {results ? "Trở lại câu hỏi" : "Xem kết quả"}
        </button>}
    </div>
  );

  return (
    <LearningLayout list={false} title={query.data.title || "Luyện tập"} subtitle={query.data.subject_name} backTo={backTo}
      className="learning-practice-workspace" panel={panel}>
      {results ? (
        <section className="learning-practice-results" ref={resultsStart} tabIndex={-1} aria-labelledby="practice-results-title">
          <header className="learning-practice-card learning-result-summary">
            <h2 id="practice-results-title" className="learning-result-heading">
              Kết quả luyện tập
            </h2>
            <p className="learning-list-meta">{completed === questions.length ? "Đã trả lời toàn bộ" : `Kết quả hiện tại · Còn ${questions.length - completed} câu chưa trả lời`}</p>
            <dl className="learning-result-totals">
              <div><dt>Đã trả lời</dt><dd>{completed}/{questions.length}</dd></div>
              {correctCount + incorrectCount > 0 && <>
                <div data-practice-state="correct"><dt><CircleCheck size={17} aria-hidden="true" /> Đúng</dt><dd>{correctCount}</dd></div>
                <div data-practice-state="incorrect"><dt><CircleX size={17} aria-hidden="true" /> Sai</dt><dd>{incorrectCount}</dd></div>
              </>}
            </dl>
            <div className="learning-result-meter" aria-hidden="true">
              {[
                { state: "correct", count: correctCount },
                { state: "incorrect", count: incorrectCount },
                { state: "answered", count: completed - correctCount - incorrectCount },
                { state: "unanswered", count: questions.length - completed },
              ].filter(segment => segment.count > 0).map(segment => (
                <span key={segment.state} data-practice-state={segment.state} style={{ flexGrow: segment.count }} />
              ))}
            </div>
            {completed > correctCount + incorrectCount && (
              <p className="learning-list-meta">{completed - correctCount - incorrectCount} câu đã trả lời chưa có kết quả đúng/sai.</p>
            )}
          </header>
          {questions.map((item, order) => (
            <article className="learning-practice-card" key={item.question_id ?? order}>
              <header className="learning-submission-section-title">
                <div className="learning-result-question-label">
                  <h3>Câu {order + 1}</h3>
                  {graded[order] === true && <span data-practice-state="correct"><CircleCheck size={15} aria-hidden="true" /> Đúng</span>}
                  {graded[order] === false && <span data-practice-state="incorrect"><CircleX size={15} aria-hidden="true" /> Sai</span>}
                </div>
                <button type="button" className="text-button" onClick={() => { move(order); setResults(false); }}>
                  Xem lại câu {order + 1} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </header>
              <QuestionContent content={item.content} images={item.image_urls} />
              <PracticeChoices question={item} answer={saved(item)} />
              {item.confirmed_error && <p>Đã thu hồi do sai sót</p>}
              {item.my_interaction?.answered ? <AnswerFeedback question={item} answer={saved(item)} showStatus={graded[order] == null} />
                : <p className="learning-list-meta">Bạn chưa trả lời câu này.</p>}
            </article>
          ))}
        </section>
      ) : question && (
        <>
          <section className="learning-practice-card learning-practice-question" ref={taskStart} tabIndex={-1}
            aria-labelledby="practice-question-number">
            <header className="learning-task-heading">
              <h2 id="practice-question-number">Câu {index + 1} <span>/ {questions.length}</span></h2>
              {index === questions.length - 1 && <span className="learning-list-meta">Câu cuối</span>}
            </header>
            <QuestionContent content={question.content} images={question.image_urls} />
            {question.confirmed_error && <p role="status">Câu hỏi đã bị thu hồi do sai sót.</p>}
            <form id="learning-practice-answer" onSubmit={submit} aria-label="Trả lời câu hỏi">
              <fieldset disabled={mutation.isPending || question.confirmed_error || !!question.my_interaction?.answered ||
                (validId(question.question_id) && reloadRequired.has(question.question_id))}>
                <legend className="practice-instruction">{question.my_interaction?.answered ? "Các phương án" : "Chọn một hoặc nhiều đáp án"}</legend>
                <PracticeChoices question={question} answer={saved(question)} selected={selected}
                  onSelect={(key, checked) => setSelected(current => checked ? [...current, key] : current.filter(value => value !== key))} />
              </fieldset>
              {validation && <ErrorNotice message={validation} />}
              {mutation.isError && mutation.variables?.questionId === question.question_id && (
                <ErrorNotice message={
                  axios.isAxiosError(mutation.error) && mutation.error.response?.status === 409
                    ? "Câu hỏi này đã được trả lời. Tải lại để xem trạng thái mới nhất; không gửi lại đáp án."
                    : axios.isAxiosError(mutation.error) && !mutation.error.response
                      ? "Chưa xác nhận được việc ghi nhận đáp án. Hãy tải lại câu hỏi để kiểm tra trước khi gửi tiếp."
                      : errorMessage(mutation.error)
                } />
              )}
              {validId(question.question_id) && reloadRequired.has(question.question_id) && (
                <button type="button" className="button button-secondary" disabled={query.isFetching} onClick={() => void reload()}>
                  <RefreshCw size={16} /> Tải lại câu hỏi
                </button>
              )}
            </form>
            {question.my_interaction?.answered && <AnswerFeedback question={question} answer={saved(question)} />}
            <footer className="learning-practice-actions">
              <button type="button" className="button button-ghost" disabled={index === 0 || mutation.isPending} onClick={() => jump(index - 1)}>
                <ArrowLeft size={16} /> Câu trước
              </button>
              {index < questions.length - 1 && <button type="button"
                className={question.my_interaction?.answered ? "button button-primary" : "button button-secondary"}
                disabled={mutation.isPending} onClick={() => jump(index + 1)}>
                Câu tiếp <ArrowRight size={16} />
              </button>}
              {finalAnswered && <button type="button" className="button button-primary" onClick={() => setResults(true)}>
                Xem kết quả <ArrowRight size={16} aria-hidden="true" />
              </button>}
              {!question.confirmed_error && !question.my_interaction?.answered && (
                <button type="submit" form="learning-practice-answer" className="button button-primary"
                  disabled={!selected.length || mutation.isPending || !validId(question.question_id) || reloadRequired.has(question.question_id!)}>
                  {mutation.isPending ? "Đang chấm…" : "Gửi đáp án"}
                </button>
              )}
            </footer>
          </section>
          {validId(question.question_id) && (
            <QuestionInsights key={question.question_id} questionId={question.question_id}
              canRate={!question.my_interaction?.rated} withdrawn={question.confirmed_error}
              interaction={question.my_interaction} withDiscussion compact={student} />
          )}
        </>
      )}
    </LearningLayout>
  );
}

function reviewAnswers(question: PracticeQuestionDto, answer?: SavedAnswer) {
  if (!question.my_interaction?.answered || (!answer && question.hidden_fields?.question_updated_since_answer)) return {};
  const history = question.hidden_fields;
  const keys = (answer?.response.correct_answer ?? history?.correct_answer)?.trim().split(/[,;\s]+/).filter(Boolean);
  return {
    correctKeys: keys?.length && keys.every(key => question.options?.some(option => option.key === key)) ? keys : undefined,
    chosenKeys: answer?.selected ?? history?.selected_options?.map(option => option.key),
  };
}

function PracticeChoices({ question, answer, selected = [], onSelect }: {
  question: PracticeQuestionDto;
  answer?: SavedAnswer;
  selected?: string[];
  onSelect?: (key: string, checked: boolean) => void;
}) {
  const interactive = !!onSelect && !question.my_interaction?.answered;
  const { correctKeys, chosenKeys } = reviewAnswers(question, answer);
  const Row = interactive ? "label" : "div";

  return (
    <div className="learning-practice-choices" data-review={!interactive || undefined}>
      {question.options?.map((option, order) => {
        const key = option.key;
        const chosen = !!key && (interactive ? selected.includes(key) : chosenKeys?.includes(key));
        const right = !!key && correctKeys?.includes(key);
        const wrong = !!correctKeys && chosen && !right;
        const image = imageUrl(option.media_url);
        return (
          <Row key={`${key}-${order}`} className="practice-choice" data-selected={interactive && chosen || undefined}
            data-practice-state={right ? "correct" : wrong ? "incorrect" : undefined}>
            {interactive && <input type="checkbox" disabled={!key} checked={!!chosen}
              onChange={event => key && onSelect(key, event.target.checked)} />}
            <span className="option-key">{key || order + 1}</span>
            <span>
              {option.text}
              {image && <img className="practice-option-image" src={image} alt={`Hình phương án ${key || order + 1}`} />}
              {!interactive && (right || chosen) && <small>
                {right ? <Check size={15} aria-hidden="true" /> : wrong ? <X size={15} aria-hidden="true" /> : null}
                {[right ? "Đáp án đúng" : wrong ? "Không đúng" : undefined, chosen ? "Bạn đã chọn" : undefined].filter(Boolean).join(" · ")}
              </small>}
            </span>
          </Row>
        );
      })}
    </div>
  );
}
