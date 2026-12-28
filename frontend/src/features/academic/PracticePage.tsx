import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Check, CircleMinus, RefreshCw, X } from "lucide-react";
import axios from "axios";
import { imageUrl } from "../../components/Avatar";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { errorMessage } from "../../lib/api";
import { routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { AcademicPage, QuestionContent } from "./components";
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
}: {
  question: PracticeQuestionDto;
  answer?: SavedAnswer;
}) {
  const correct = answerResult(question, answer);
  const fields = question.hidden_fields;
  const choices = answer?.selected ?? fields?.selected_options?.map(option => option.key || option.text).filter(Boolean);
  const solution = answer?.response.correct_answer || fields?.correct_answer;
  const explanation = answer?.response.explanation || fields?.explanation;
  return (
    <div
      className={`answer-feedback ${correct === true ? "answer-correct" : correct === false ? "answer-incorrect" : ""}`}
      role="status"
    >
      <strong>
        {correct === true
          ? "Chính xác!"
          : correct === false
            ? "Chưa chính xác."
            : "Bạn đã trả lời câu hỏi này."}
      </strong>
      {choices?.length ? <p>Bạn đã chọn {choices.join(", ")}</p>
        : correct == null && <p>Chưa có chi tiết kết quả của lượt trước.</p>}
      {fields?.question_updated_since_answer && !answer && <p>Câu hỏi đã thay đổi kể từ lần trả lời này.</p>}
      {solution && (
        <p>
          Đáp án đúng:{" "}
          <strong>
            {solution}
          </strong>
        </p>
      )}
      {explanation && (
        <p className="answer-explanation">
          {explanation}
        </p>
      )}
    </div>
  );
}
export function PracticePage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const [params] = useSearchParams();
  const initialQuestionId = routeId(params.get("question_id") ?? undefined);
  const backTo = useBackTarget("/question-bank", ["/practice-catalog", "/search"]);
  if (!id) return <AcademicPage backTo={backTo}><ErrorNotice message="Mã bộ câu hỏi không hợp lệ." /></AcademicPage>;
  return <PracticeSession key={`${id}:${initialQuestionId ?? ""}`} id={id} initialQuestionId={initialQuestionId} backTo={backTo} />;
}

function PracticeSession({ id, initialQuestionId, backTo }: { id: number; initialQuestionId?: number; backTo: string }) {
  const student = useProfile().data?.role === "STUDENT";
  const taskStart = useRef<HTMLElement>(null);
  const query = usePractice(id);
  const client = useQueryClient();
  const answerKey = ["academic", "answers", id] as const;
  const [answers, setAnswers] = useState<SavedAnswers>(
    () => client.getQueryData<SavedAnswers>(answerKey) || {},
  );
  const [position, setIndex] = useState<number>();
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState(false);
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

  const panel = (
    <div className="learning-practice-panel">
      <h2>Tiến độ luyện tập</h2>
      <p className="learning-review-ratio"><strong>{completed}/{questions.length}</strong> câu đã trả lời</p>
      <progress value={completed} max={questions.length} aria-label="Tiến độ trả lời" />
      <nav className="learning-review-index" aria-label="Chuyển câu hỏi">
        <h3>Mục lục câu hỏi</h3>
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
      <button type="button" className="button button-secondary" disabled={mutation.isPending}
        onClick={() => setResults(!results)}>{results ? "Trở lại câu hỏi" : "Xem kết quả"}</button>
    </div>
  );

  return (
    <AcademicPage title={query.data.title || "Luyện tập"} subtitle={query.data.subject_name} backTo={backTo}
      className="learning-practice-workspace" learningPanel={panel}>
      {!student && panel}
      {results ? (
        <section className="learning-practice-results" aria-labelledby="practice-results-title">
          <header className="learning-practice-card">
            <h2 id="practice-results-title">Kết quả luyện tập</h2>
            <dl className="learning-result-totals">
              <div><dt>Đã trả lời</dt><dd>{completed}/{questions.length}</dd></div>
              {correctCount + incorrectCount > 0 && <>
                <div data-practice-state="correct"><dt>Đúng</dt><dd>{correctCount}</dd></div>
                <div data-practice-state="incorrect"><dt>Sai</dt><dd>{incorrectCount}</dd></div>
              </>}
            </dl>
            {completed > correctCount + incorrectCount && (
              <p className="learning-list-meta">{completed - correctCount - incorrectCount} câu đã trả lời chưa có kết quả đúng/sai.</p>
            )}
          </header>
          {questions.map((item, order) => (
            <article className="learning-practice-card" key={item.question_id ?? order}>
              <header className="learning-submission-section-title">
                <h3>Câu {order + 1}</h3>
                <button type="button" className="text-button" onClick={() => { move(order); setResults(false); }}>
                  Xem lại câu {order + 1} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </header>
              <QuestionContent content={item.content} images={item.image_urls} options={item.options} />
              {item.confirmed_error && <p>Đã thu hồi do sai sót</p>}
              {item.my_interaction?.answered ? <AnswerFeedback question={item} answer={saved(item)} />
                : <p className="learning-list-meta">Bạn chưa trả lời câu này.</p>}
            </article>
          ))}
        </section>
      ) : question && (
        <>
          <section className="learning-practice-card learning-practice-question" ref={taskStart} tabIndex={-1}
            aria-labelledby="practice-question-number">
            <h2 id="practice-question-number">Câu {index + 1} <span>/ {questions.length}</span></h2>
            <QuestionContent content={question.content} images={question.image_urls} />
            {question.confirmed_error && <p role="status">Câu hỏi đã bị thu hồi do sai sót.</p>}
            <form id="learning-practice-answer" onSubmit={submit} aria-label="Trả lời câu hỏi">
              <fieldset disabled={mutation.isPending || question.confirmed_error || !!question.my_interaction?.answered ||
                (validId(question.question_id) && reloadRequired.has(question.question_id))}>
                <legend className="practice-instruction">Chọn một hoặc nhiều đáp án</legend>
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
            {question.my_interaction?.answered ? <AnswerFeedback question={question} answer={saved(question)} />
              : !question.confirmed_error && <p className="learning-list-meta">Mỗi câu chỉ được gửi đáp án một lần.</p>}
            <footer className="learning-practice-actions">
              <button type="button" className="button button-ghost" disabled={index === 0 || mutation.isPending} onClick={() => jump(index - 1)}>
                <ArrowLeft size={16} /> Câu trước
              </button>
              <button type="button" className={question.my_interaction?.answered && index < questions.length - 1 ? "button button-primary" : "button button-secondary"}
                disabled={index >= questions.length - 1 || mutation.isPending} onClick={() => jump(index + 1)}>
                Câu tiếp <ArrowRight size={16} />
              </button>
              {!question.confirmed_error && !question.my_interaction?.answered && (
                <button type="submit" form="learning-practice-answer" className="button button-primary"
                  disabled={mutation.isPending || !validId(question.question_id) || reloadRequired.has(question.question_id!)}>
                  {mutation.isPending ? "Đang chấm…" : "Gửi đáp án"}
                </button>
              )}
            </footer>
            {(query.data.session_code || question.question_code) && <details className="learning-submission-code">
              <summary>Mã bộ và câu hỏi</summary>
              {query.data.session_code && <div>Mã bộ <code>{query.data.session_code}</code></div>}
              {question.question_code && <div>Mã câu hỏi <code>{question.question_code}</code></div>}
            </details>}
          </section>
          {validId(question.question_id) && (
            <QuestionInsights key={question.question_id} questionId={question.question_id}
              canRate={!question.my_interaction?.rated} withdrawn={question.confirmed_error}
              interaction={question.my_interaction} withDiscussion compact={student} />
          )}
        </>
      )}
    </AcademicPage>
  );
}

function PracticeChoices({ question, answer, selected, onSelect }: {
  question: PracticeQuestionDto;
  answer?: SavedAnswer;
  selected: string[];
  onSelect: (key: string, checked: boolean) => void;
}) {
  const answered = !!question.my_interaction?.answered;
  const history = question.hidden_fields;
  const comparable = answered && (answer || history?.question_updated_since_answer !== true);
  const options = question.options ?? [];
  const correct = comparable ? (answer?.response.correct_answer ?? history?.correct_answer)?.trim().split(/[,;\s]+/) : undefined;
  const confirmed = correct?.every(key => options.some(option => option.key === key)) ? correct : undefined;
  const submitted = comparable ? answer?.selected ?? history?.selected_options?.map(option => option.key) : undefined;

  return (
    <div className="learning-practice-choices">
      {options.map((option, order) => {
        const key = option.key;
        const chosen = !!key && (answered ? submitted?.includes(key) === true : selected.includes(key));
        const right = !!key && confirmed?.includes(key);
        const wrong = answered && chosen && !!confirmed && !right;
        return (
          <label key={`${key}-${order}`} className="practice-choice" data-selected={chosen || undefined}
            data-practice-state={right ? "correct" : wrong ? "incorrect" : undefined}>
            <input type="checkbox" disabled={!key} checked={chosen} onChange={event => key && onSelect(key, event.target.checked)} />
            <span className="option-key">{key || order + 1}</span>
            <span>
              {option.text}
              {imageUrl(option.media_url) && <img className="practice-option-image" src={imageUrl(option.media_url)}
                alt={`Hình phương án ${key || order + 1}`} />}
              {answered && (right || chosen) && <small>{[chosen ? "Bạn đã chọn" : undefined, right ? "Đáp án đúng" : wrong ? "Không đúng" : undefined].filter(Boolean).join(" · ")}</small>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
