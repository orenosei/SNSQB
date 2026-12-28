import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Bot, Bug, CalendarClock, ClipboardCheck, Database, FilePlus2, FolderOpen, ShieldCheck, Target, Users } from "lucide-react";
import { Link } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import {
  api,
  ApiError,
  type ApiEnvelope,
  errorMessage,
  unwrap,
} from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { useSubjects, useSubmissions } from "../academic/api";
import { QuestionContent } from "../academic/components";
import type { QuestionOption } from "../academic/types";
import { readRewards } from "./api";
import { predictionOutcome, usePredictionHistory } from "./ChallengeHistory";

type PredictionInput =
  | {
      session_id: number;
      predicted_llm_count: number;
      predicted_human_count: number;
    }
  | { subject_id: number; predicted_bank_size: number }
  | { minigame_session_id: number; selected_llm_question_ids: number[] };

function isAlreadyPredictedError(error: unknown) {
  if (error instanceof ApiError && error.code === "2201") return true;
  if (isAxiosError(error)) {
    const code = (error.response?.data as { code?: unknown } | undefined)?.code;
    if (code === "2201" || error.response?.status === 409) return true;
  }
  return false;
}

function useGamePrediction(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: PredictionInput) =>
      unwrap(await api.post<ApiEnvelope<unknown>>(path, body)),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: ["rewards", "/games/my-predictions"],
      }),
  });
}

function CountPrediction({
  game,
}: {
  game: "approved-questions" | "bank-size";
}) {
  const approved = game === "approved-questions";
  const submissions = useSubmissions(undefined, undefined, approved);
  const subjects = useSubjects(!approved);
  const prediction = useGamePrediction(`/games/prediction/${game}`);
  const [target, setTarget] = useState("");
  const [submitted, setSubmitted] = useState<number[]>([]);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const sending = useRef(false);
  const [count, setCount] = useState(approved ? "" : "100");
  const [human, setHuman] = useState("");
  const id = routeId(target);
  const sessions =
    submissions.data?.pages
      .flatMap((page) => page.contents || [])
      .filter((item) => item.status !== "RESOLVED") || [];
  const options = approved
    ? sessions.map((session) => ({
        id: session.session_id,
        label: session.title || session.session_code,
      }))
    : subjects.data?.map((subject) => ({
        id: subject.subject_id,
        label: [subject.code, subject.name].filter(Boolean).join(" · ") || `#${subject.subject_id}`,
      }));
  const amount = Number(count);
  const humanAmount = Number(human);
  const questionCount = sessions.find((session) => session.session_id === id)?.question_counts;
  const exceedsTotal = approved && questionCount != null && amount + humanAmount > questionCount;
  const valid = (number: number) =>
    Number.isInteger(number) && number >= 0 && number <= 2147483647;
  const canSubmit =
    id && options?.some((option) => option.id === id) && !submitted.includes(id) &&
    !exceedsTotal && count !== "" &&
    valid(amount) &&
    (!approved || (human !== "" && valid(humanAmount)));
  return (
    <section className={approved ? "game-panel-stack" : "surface rewards-panel game-panel-stack challenge-form-panel"}>
      <h3>{approved ? "Dự đoán cho bộ câu hỏi đã gửi" : "Dự đoán theo môn học"}</h3>
      {(approved ? submissions.isPending : subjects.isPending) && (
        <Loading label={approved ? "Đang tải bộ câu hỏi…" : "Đang tải môn học…"} />
      )}
      {approved && submissions.isError && (
        <QueryError
          error={submissions.error}
          retry={() => void submissions.refetch()}
        />
      )}
      {!approved && subjects.isError && (
        <QueryError
          error={subjects.error}
          retry={() => void subjects.refetch()}
        />
      )}
      {!approved && subjects.isSuccess && !options?.length && (
        <EmptyState title="Chưa có môn học để dự đoán" />
      )}
      <form
        className="rewards-form challenge-entry-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit || sending.current || prediction.isPending) return;
          sending.current = true;
          prediction.mutate(
            approved
              ? {
                  session_id: id,
                  predicted_llm_count: amount,
                  predicted_human_count: humanAmount,
                }
              : { subject_id: id, predicted_bank_size: amount },
            {
              onSuccess: () => setSubmitted((items) => [...items, id]),
              onError: (error) => {
                if (!approved && isAlreadyPredictedError(error)) {
                  setDuplicateOpen(true);
                }
              },
              onSettled: () => { sending.current = false; },
            },
          );
        }}
      >
        <label>
          {approved ? "Bộ câu hỏi đã gửi" : "Môn học"}
          <SelectMenu
            ariaLabel={approved ? "Bộ câu hỏi đã gửi" : "Môn học"}
            required
            disabled={prediction.isPending}
            value={target}
            onChange={(value) => {
              setTarget(value);
              setDuplicateOpen(false);
              prediction.reset();
            }}
            options={[
              { value: "", label: approved ? "Chọn bộ câu hỏi" : "Chọn một môn học…" },
              ...(options ?? [])
                .filter((item) => validId(item.id))
                .map((item) => ({ value: String(item.id), label: item.label || `#${item.id}` })),
            ]}
          />
        </label>
        {approved && (
          <LoadMore
            hasNext={submissions.hasNextPage}
            pending={submissions.isFetchingNextPage}
            load={() => void submissions.fetchNextPage()}
          />
        )}
        <div className="challenge-inputs" data-paired={approved || undefined}>
          <label>
            {approved
              ? "Số câu do AI tạo được duyệt"
              : "Tổng số câu hỏi dự đoán"}
            <input
              type="number"
              min={0}
              max={2147483647}
              required
              value={count}
              onChange={(event) => setCount(event.target.value)}
            />
          </label>
          {approved && (
            <label>
              Số câu do con người tạo được duyệt{" "}
              <input
                type="number"
                min={0}
                max={2147483647}
                required
                value={human}
                onChange={(event) => setHuman(event.target.value)}
              />
            </label>
          )}
        </div>
        {approved && questionCount != null && <p className="muted">Số câu trong bộ: {questionCount}</p>}
        {exceedsTotal && <ErrorNotice message="Tổng dự đoán không được vượt số câu trong bộ." />}
        <button
          className="button button-primary"
          disabled={!canSubmit || prediction.isPending}
        >
          {prediction.isPending ? "Đang gửi…" : "Gửi dự đoán"}
        </button>
      </form>
      {!!id && submitted.includes(id) && (
        <p role="status" className="notice notice-success">Đã gửi dự đoán.</p>
      )}
      {prediction.isError && !duplicateOpen && (
        <ErrorNotice message={errorMessage(prediction.error)} />
      )}
      {duplicateOpen && (
        <Modal
          title="Bạn đã dự đoán cho môn này"
          onClose={() => setDuplicateOpen(false)}
        >
          <p>Mỗi môn chỉ được dự đoán một lần, nên bạn không thể dự đoán lại.</p>
          <div className="form-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setDuplicateOpen(false)}
            >
              Đóng
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

type GameSession = {
  session_id?: number;
  start_time?: string;
  end_time?: string;
  questions?: {
    question_id: number;
    content?: string;
    image_urls?: string[];
    options?: QuestionOption[];
  }[];
};

function IdentifyAI() {
  const [selection, setSelection] = useState<{ session?: number; ids: number[] }>({ ids: [] });
  const [submitted, setSubmitted] = useState<number[]>([]);
  const [now, setNow] = useState(Date.now);
  const sending = useRef(false);
  const session = useQuery({
    queryKey: ["rewards", "game-6"],
    queryFn: ({ signal }) =>
      readRewards<GameSession>("/games/prediction/active-session", signal),
    retry: false,
  });
  const prediction = useGamePrediction("/games/prediction/submit");
  const data = session.data;
  const history = usePredictionHistory(undefined, undefined, validId(data?.session_id));
  const record = history.data?.contents?.find(item =>
    item.game_type === "GAME_6_LLM_IDENTIFICATION" && item.target_id === data?.session_id);
  const checked = selection.session === data?.session_id ? selection.ids : [];
  const start = Date.parse(data?.start_time || "");
  const end = Date.parse(data?.end_time || "");
  const questions = [...new Map((data?.questions || [])
    .filter(question => validId(question.question_id))
    .map(question => [question.question_id, question])).values()];
  const isClosed = (time: number) => start > time || end <= time;
  const unavailable = isClosed(now) || questions.length < 7;
  const noActiveSession = isAxiosError(session.error)
    ? session.error.response?.status === 404
    : session.error instanceof ApiError && session.error.code === "9994";
  useEffect(() => { setNow(Date.now()); }, [start, end]);
  useEffect(() => {
    const next = [start, end].filter(time => time > Date.now()).sort((a, b) => a - b)[0];
    if (!next) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(next - Date.now() + 1, 2147483647));
    return () => clearTimeout(timer);
  }, [start, end, now]);
  return (
    <section className="surface rewards-panel game-panel-stack challenge-ai-panel">
      {session.isPending && <Loading label="Đang tải phiên chơi…" />}
      {noActiveSession || (session.isSuccess && !validId(data?.session_id)) ? (
        <div className="challenge-empty">
          <span className="challenge-art"><Bot size={48} aria-hidden="true" /></span>
          <h3>Chưa có phiên thử thách đang mở</h3>
        </div>
      ) : session.isError ? (
        <QueryError error={session.error} retry={() => void session.refetch()} />
      ) : null}
      {data && validId(data.session_id) && (
        <>
          {record ? (
            <p className="challenge-session-status">
              <strong>{record.status === "RESOLVED" ? "Đã có kết quả" : "Đã tham gia"}</strong>
              {record.status === "RESOLVED" && <span>{predictionOutcome(record).label}</span>}
              <Link to="/rewards?tab=challenges&view=history">Lịch sử</Link>
            </p>
          ) : !isClosed(now) && <p className="x-post-meta">Đang có phiên thử thách. Chọn các câu do AI tạo.</p>}
          <p className="x-post-meta">
            Đã chọn <strong>{checked.length}</strong> câu.{" "}
            {data.end_time && `Hạn gửi ${formatTime(data.end_time)}.`}
          </p>
          {isClosed(now) && <p className="notice">{start > now ? "Phiên chưa mở." : "Phiên đã hết hạn."}</p>}
          {questions.length < 7 && <p className="notice">Phiên chưa có đủ bảy câu hỏi khả dụng.</p>}
          <fieldset
            disabled={unavailable || prediction.isPending || !!record || submitted.includes(data.session_id)}
            className="rewards-form challenge-question-list"
          >
            {questions.map((question) => (
              <article
                className="rewards-question"
                key={question.question_id}
              >
                <QuestionContent
                  content={question.content}
                  images={question.image_urls}
                  options={question.options}
                />
                <label className="practice-choice">
                  <input
                    type="checkbox"
                    checked={checked.includes(question.question_id)}
                    onChange={(event) =>
                      setSelection({
                        session: data.session_id,
                        ids: event.target.checked ? [...checked, question.question_id]
                          : checked.filter((id) => id !== question.question_id),
                      })
                    }
                  />
                  <span>Câu này do AI tạo</span>
                </label>
              </article>
            ))}
            <button
              className="button button-primary"
              disabled={!checked.length}
              onClick={() => {
                const id = data.session_id!;
                if (sending.current || record || unavailable || isClosed(Date.now()) || submitted.includes(id)) return;
                sending.current = true;
                prediction.mutate({
                  minigame_session_id: id,
                  selected_llm_question_ids: checked.filter(id => questions.some(question => question.question_id === id)),
                }, {
                  onSuccess: () => setSubmitted(items => [...items, id]),
                  onSettled: () => { sending.current = false; },
                });
              }}
            >
              {prediction.isPending ? "Đang gửi…" : "Gửi dự đoán"}
            </button>
          </fieldset>
        </>
      )}
      {validId(data?.session_id) && submitted.includes(data.session_id) && (
        <p role="status" className="notice notice-success">Đã nộp dự đoán.</p>
      )}
      {prediction.isError && (
        <ErrorNotice message={errorMessage(prediction.error)} />
      )}
    </section>
  );
}

export const challenges = [
  { id: "participants", label: "Nộp bài ngày mai", reward: "Gửi trước 22:00", icon: Users, tone: "blue", action: "Dự đoán" },
  { id: "approved-questions", label: "Dự đoán số câu được duyệt", reward: "+0,5 điểm công khai", icon: ClipboardCheck, tone: "green", action: "Dự đoán" },
  { id: "confidence", label: "Độ tự tin của tác giả", reward: "+0,25 điểm công khai", icon: Target, tone: "orange", action: "Xem thể lệ" },
  { id: "bank-size", label: "Quy mô ngân hàng câu hỏi", reward: "Chốt cuối học kỳ", icon: Database, tone: "indigo", action: "Dự đoán" },
  { id: "error-hunter", label: "Thợ săn lỗi", reward: "Thưởng khi báo lỗi được xác nhận", icon: Bug, tone: "red", action: "Xem chi tiết" },
  { id: "ai", label: "Phán đoán AI", reward: "Thứ Bảy hằng tuần", icon: Bot, tone: "purple", action: "Xem phiên" },
];

function ConfidenceStatus() {
  const latest = usePredictionHistory().data?.contents?.find(item => item.game_type === "GAME_3_AUTHOR_CONFIDENCE");
  if (!latest) return null;
  const outcome = predictionOutcome(latest);
  return (
    <div className="challenge-session-status">
      <span>Lượt gần nhất <strong className={`academic-badge ${outcome.tone}`}>{outcome.label}</strong></span>
      <Link to="/rewards?tab=challenges&view=history">Xem lịch sử</Link>
    </div>
  );
}

export function MoreGames({ game }: { game: string }) {
  const [showSubmitted, setShowSubmitted] = useState(false);
  const [openedSubmitted, setOpenedSubmitted] = useState(false);
  return (
    <>
      {game === "ai" ? (
        <IdentifyAI />
      ) : game === "approved-questions" ? (
        <section className="challenge-section-stack">
          <div className="challenge-entry-options">
            <Link className="surface challenge-entry-option" to="/submissions/new">
              <span className="reward-icon"><FilePlus2 size={26} aria-hidden="true" /></span>
              <strong>Tạo bộ câu hỏi mới</strong>
              <span>Dự đoán khi gửi bộ câu hỏi.</span>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            <button type="button" className="surface challenge-entry-option"
              aria-expanded={showSubmitted} aria-controls="approved-prediction-form" onClick={() => { setOpenedSubmitted(true); setShowSubmitted(!showSubmitted); }}>
              <span className="reward-icon"><FolderOpen size={26} aria-hidden="true" /></span>
              <strong>Dự đoán cho bộ câu hỏi đã gửi</strong>
              <span>Chọn một bộ câu hỏi đang chờ xử lý.</span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </div>
          <p className="challenge-rule-note">Dự đoán riêng số câu do AI tạo và số câu tự biên soạn được duyệt. Bạn nhận thưởng nếu cả hai số khớp khi giảng viên chốt phiên.</p>
          <div id="approved-prediction-form" className="surface rewards-panel challenge-form-panel approved-prediction-panel" hidden={!showSubmitted}>
            {openedSubmitted && <CountPrediction game="approved-questions" />}
          </div>
        </section>
      ) : game === "confidence" ? (
        <section className="surface rewards-panel game-panel-stack">
          <ol className="confidence-timeline" aria-label="Các mốc xét kết quả">
            <li><span><ClipboardCheck size={20} aria-hidden="true" /></span><strong>Chốt phiên</strong><p>Tự động tham gia với phiên có từ 10 câu hỏi.</p></li>
            <li><span><CalendarClock size={20} aria-hidden="true" /></span><strong>Ngày 14</strong><p>Xét lần đầu, mỗi câu cần ít nhất 3 lượt đánh giá hợp lệ.</p></li>
            <li><span><Target size={20} aria-hidden="true" /></span><strong>Ngày 28 hoặc cuối kỳ</strong><p>Nếu cần xét lại, chọn mốc đến trước.</p></li>
          </ol>
          <ConfidenceStatus />
          <details className="game-secondary-fold">
            <summary>Thể lệ chi tiết</summary>
            <ol className="game-rules-list">
              <li>Khi chốt phiên có ít nhất 10 câu hỏi, bạn tự động tham gia. Hệ thống xét 10 câu đầu theo thứ tự đề xuất, gồm cả câu bị từ chối.</li>
              <li>Hệ thống xét lần đầu sau 14 ngày kể từ khi chốt phiên. Mỗi câu cần ít nhất 3 người khác tác giả đánh giá.</li>
              <li>Điểm đánh giá trung bình và độ tự tin được so trên thang 0–4. Chênh tối đa 0,5 điểm được tính là khớp.</li>
              <li>Ít nhất 5 câu khớp được thưởng <strong>0,25 điểm công khai</strong>. Nếu 6 câu trở lên lệch quá 0,5 điểm, lượt dự đoán kết thúc với kết quả chưa chính xác.</li>
              <li>Nếu chưa thể kết luận, hệ thống xét lại ở mốc 28 ngày hoặc lúc chốt sổ học kỳ, tùy mốc nào đến trước. Nếu vẫn chưa thể kết luận, lịch sử sẽ ghi “Chưa đủ dữ liệu”.</li>
              <li>Nếu học kỳ chốt sổ trước mốc 14 ngày, hệ thống xét kết quả ngay khi chốt sổ.</li>
              <li>Kết quả thắng hoặc thua được chốt ngay khi đủ điều kiện. Bạn vẫn có thể sửa đánh giá sau đó; lịch sử hiển thị số liệu tại lần xét đã chốt.</li>
            </ol>
          </details>
        </section>
      ) : game === "error-hunter" ? (
        <section className="surface rewards-panel challenge-mission">
          <span className="challenge-art"><ShieldCheck size={48} aria-hidden="true" /></span>
          <div>
            <h3>Báo lỗi khi luyện tập</h3>
            <p>Báo lỗi kiến thức, dữ kiện hoặc đáp án. Mỗi báo lỗi hợp lệ được thưởng khi giảng viên xác nhận.</p>
            <div className="inline-actions">
              <Link className="button button-primary" to="/practice-catalog">
                Luyện tập câu hỏi
              </Link>
              <Link className="button button-secondary" to="/submissions?tab=error-reports">
                Báo lỗi của tôi
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <div className="challenge-layout">
          <CountPrediction key="bank-size" game="bank-size" />
          <aside className="surface rewards-panel challenge-facts" aria-label="Điều kiện dự đoán">
            <h3>Kết quả</h3>
            <div><CalendarClock size={20} aria-hidden="true" /><p>Thời điểm chốt<strong>Cuối học kỳ</strong></p></div>
            <div><BookOpen size={20} aria-hidden="true" /><p>Dự đoán tổng số câu được duyệt vào ngân hàng của môn đã chọn.</p></div>
          </aside>
        </div>
      )}
    </>
  );
}
