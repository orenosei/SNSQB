import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Bug, CheckCircle2, Database, Target } from "lucide-react";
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
    <section className={approved ? "game-panel-stack" : "surface rewards-panel game-panel-stack"}>
      {!approved && (
        <div>
          <h2>Quy mô ngân hàng câu hỏi cuối kỳ</h2>
          <p className="x-post-meta">
            Dự đoán tổng số câu hỏi được duyệt vào ngân hàng đề của một môn khi học kỳ kết thúc.
          </p>
        </div>
      )}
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
        className="rewards-form"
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
    <section className="surface rewards-panel game-panel-stack">
      <div>
        <h2>Phán đoán câu hỏi do AI tạo</h2>
        <p className="x-post-meta">
          Phiên thử thách mở vào thứ Bảy. Chọn những câu hỏi bạn cho rằng do AI tạo.
        </p>
      </div>
      {session.isPending && <Loading label="Đang tải phiên chơi…" />}
      {session.isError &&
        (noActiveSession ? (
          <EmptyState
            title="Chưa có phiên thử thách đang mở"
            description="Phiên thử thách mới sẽ mở vào thứ Bảy hằng tuần."
          />
        ) : (
          <QueryError
            error={session.error}
            retry={() => void session.refetch()}
          />
        ))}
      {session.isSuccess && !validId(data?.session_id) && (
        <EmptyState
          title="Chưa có phiên thử thách đang mở"
          description="Phiên thử thách mới sẽ mở vào thứ Bảy hằng tuần."
        />
      )}
      {data && validId(data.session_id) && (
        <>
          <p className="x-post-meta">
            Đã chọn <strong>{checked.length}</strong> câu.{" "}
            {data.end_time && `Hạn gửi ${formatTime(data.end_time)}.`}
          </p>
          {isClosed(now) && <p className="notice">{start > now ? "Phiên chưa mở." : "Phiên đã hết hạn."}</p>}
          {questions.length < 7 && <p className="notice">Phiên chưa có đủ bảy câu hỏi khả dụng.</p>}
          <fieldset
            disabled={unavailable || prediction.isPending || submitted.includes(data.session_id)}
            className="rewards-form"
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
                if (sending.current || unavailable || isClosed(Date.now()) || submitted.includes(id)) return;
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

const gameTabs = [
  {
    id: "approved-questions",
    label: "2 · Duyệt câu hỏi",
    reward: "+0,5đ công khai",
    icon: CheckCircle2,
  },
  {
    id: "confidence",
    label: "3 · Độ tự tin",
    reward: "+0,25đ công khai",
    icon: Target,
  },
  {
    id: "bank-size",
    label: "4 · Quy mô cuối kỳ",
    reward: "Cuối học kỳ",
    icon: Database,
  },
  {
    id: "error-hunter",
    label: "5 · Thợ săn lỗi",
    reward: "+0,5đ bí mật",
    icon: Bug,
  },
  {
    id: "ai",
    label: "6 · Phán đoán AI",
    reward: "Thử thách thứ Bảy",
    icon: Bot,
  },
] as const;

export function MoreGames() {
  const [game, setGame] = useState<(typeof gameTabs)[number]["id"]>(
    "approved-questions",
  );
  return (
    <>
      <div className="game-hub-grid" role="group" aria-label="Chọn minigame">
        {gameTabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className="game-hub-card"
              aria-pressed={game === item.id}
              onClick={() => setGame(item.id)}
            >
              <div className="game-hub-card-top">
                <span className="game-hub-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
              </div>
              <span className="game-hub-title">{item.label}</span>
              <span className="game-hub-reward">{item.reward}</span>
            </button>
          );
        })}
      </div>
      {game === "ai" ? (
        <IdentifyAI />
      ) : game === "approved-questions" ? (
        <section className="surface rewards-panel game-panel-stack">
          <div>
            <h2>Thể lệ Game 2 · Số câu hỏi được duyệt</h2>
            <p className="x-post-meta">
              Bạn có thể tham gia Game 2 ngay khi gửi phiên đề xuất câu hỏi của mình.
            </p>
          </div>
          <ol className="game-rules-list">
            <li>Khi đề xuất phiên, nhập hai số dự đoán: số câu do AI tạo và số câu do người biên soạn sẽ được duyệt.</li>
            <li>Khi giảng viên chốt phiên, hệ thống đối chiếu từng số với kết quả thực tế.</li>
            <li>Bạn nhận <strong>0,5 điểm công khai</strong> khi cả hai số đều khớp.</li>
          </ol>
          <div className="inline-actions">
            <Link className="button button-primary" to="/submissions/new">
              Đề xuất câu hỏi
            </Link>
          </div>
          <details className="game-secondary-fold">
            <summary>Hoặc dự đoán cho bộ câu hỏi đã gửi</summary>
            <div style={{ marginTop: 12 }}>
              <CountPrediction key="approved-questions" game="approved-questions" />
            </div>
          </details>
        </section>
      ) : game === "confidence" ? (
        <section className="surface rewards-panel game-panel-stack">
          <div>
            <h2>Thể lệ Game 3 · Độ tự tin của tác giả</h2>
            <p className="x-post-meta">
              Tự động ghi nhận khi chốt phiên đề xuất có đủ 10 câu hỏi. Không cần đặt thủ công.
            </p>
          </div>
          <ol className="game-rules-list">
            <li>Khi chốt phiên có ít nhất 10 câu hỏi, bạn tự động tham gia Game 3. Hệ thống xét 10 câu đầu theo thứ tự đề xuất, gồm cả câu bị từ chối.</li>
            <li>Hệ thống xét lần đầu sau 14 ngày kể từ khi chốt phiên. Mỗi câu cần ít nhất 3 người khác tác giả đánh giá.</li>
            <li>Điểm đánh giá trung bình và độ tự tin được so trên thang 0–4. Chênh tối đa 0,5 điểm được tính là khớp.</li>
            <li>Ít nhất 5 câu khớp được thưởng <strong>0,25 điểm công khai</strong>. Nếu 6 câu trở lên lệch quá 0,5 điểm, lượt dự đoán kết thúc với kết quả chưa chính xác.</li>
            <li>Nếu chưa thể kết luận, hệ thống xét lại ở mốc 28 ngày hoặc lúc chốt sổ học kỳ, tùy mốc nào đến trước. Nếu vẫn chưa thể kết luận, lịch sử sẽ ghi “Chưa đủ đánh giá”.</li>
            <li>Nếu học kỳ chốt sổ trước mốc 14 ngày, hệ thống xét kết quả ngay khi chốt sổ.</li>
            <li>Kết quả thắng hoặc thua được chốt ngay khi đủ điều kiện. Bạn vẫn có thể sửa đánh giá sau đó; lịch sử hiển thị số liệu tại lần xét đã chốt.</li>
          </ol>
        </section>
      ) : game === "error-hunter" ? (
        <section className="surface rewards-panel game-panel-stack">
          <div>
            <h2>Thợ săn lỗi câu hỏi</h2>
            <p className="x-post-meta">
              Báo lỗi kiến thức, dữ kiện hoặc đáp án trong lúc luyện tập để giảng viên thẩm định.
            </p>
            <span className="game-reward-callout">
              +0,5 điểm bí mật · Mỗi báo cáo hợp lệ được xác nhận
            </span>
          </div>
          <ol className="game-steps">
            <li>1. Luyện tập câu hỏi</li>
            <li>2. Gửi báo lỗi</li>
            <li>3. Chờ thẩm định</li>
          </ol>
          <div className="inline-actions">
            <Link className="button button-primary" to="/practice-catalog">
              Mở bộ câu hỏi luyện tập
            </Link>
            <Link className="button button-secondary" to="/rewards?tab=error-reports">
              Xem báo lỗi của tôi
            </Link>
          </div>
        </section>
      ) : (
        <CountPrediction key="bank-size" game="bank-size" />
      )}
    </>
  );
}
