import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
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
  const sending = useRef(false);
  const [count, setCount] = useState("");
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
        label: subject.name,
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
    <section className="surface rewards-panel">
      <h2>
        {approved
          ? "Dự đoán số câu được duyệt"
          : "Dự đoán quy mô ngân hàng câu hỏi"}
      </h2>
      {(approved ? submissions.isPending : subjects.isPending) && (
        <Loading label="Đang tải lựa chọn…" />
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
              prediction.reset();
            }}
            options={[
              { value: "", label: approved ? "Chọn bộ câu hỏi" : "Chọn môn học" },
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
            : "Số câu dự đoán cuối học kỳ"}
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
          disabled={!canSubmit || prediction.isPending || prediction.isSuccess}
        >
          Gửi dự đoán
        </button>
      </form>
      {!!id && submitted.includes(id) && <p role="status">Đã gửi dự đoán.</p>}
      {prediction.isError && (
        <ErrorNotice message={errorMessage(prediction.error)} />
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
    <section className="surface rewards-panel">
      <h2>Nhận diện câu hỏi do AI tạo</h2>
      {session.isPending && <Loading label="Đang tải phiên chơi…" />}
      {session.isError &&
        (noActiveSession ? (
          <p>Hiện chưa có phiên chơi mở.</p>
        ) : (
          <QueryError
            error={session.error}
            retry={() => void session.refetch()}
          />
        ))}
      {session.isSuccess && !validId(data?.session_id) && <p>Hiện chưa có phiên chơi mở.</p>}
      {data && validId(data.session_id) && (
        <>
          <p>
            Chọn tất cả câu hỏi bạn cho là do AI tạo.{" "}
            {data.end_time && `Hạn gửi ${formatTime(data.end_time)}.`}
          </p>
          {isClosed(now) && <p>{start > now ? "Phiên chưa mở." : "Phiên đã hết hạn."}</p>}
          {questions.length < 7 && <p>Phiên chưa có đủ bảy câu hỏi khả dụng.</p>}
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
              Nộp dự đoán
            </button>
          </fieldset>
        </>
      )}
      {validId(data?.session_id) && submitted.includes(data.session_id) && <p role="status">Đã nộp dự đoán.</p>}
      {prediction.isError && (
        <ErrorNotice message={errorMessage(prediction.error)} />
      )}
    </section>
  );
}

export function MoreGames() {
  const [game, setGame] = useState<"approved-questions" | "confidence" | "bank-size" | "ai">(
    "approved-questions",
  );
  return (
    <>
      <label className="rewards-filter">
        Chọn minigame
        <SelectMenu
          ariaLabel="Chọn minigame"
          value={game}
          onChange={(value) => setGame(value as typeof game)}
          options={[
            { value: "approved-questions", label: "Số câu được duyệt" },
            { value: "confidence", label: "Dự đoán mức độ yêu thích" },
            { value: "bank-size", label: "Quy mô ngân hàng" },
            { value: "ai", label: "Nhận diện câu hỏi AI" },
          ]}
        />
      </label>
      {game === "ai" ? (
        <IdentifyAI />
      ) : game === "confidence" ? (
        <section className="surface rewards-panel">
          <h2>Game 3 · Dự đoán mức độ yêu thích</h2>
          <p>Chưa có chế độ tham gia riêng. Bạn có thể khai báo mức tự tin trong biểu mẫu đóng góp và xem kết quả máy chủ đã ghi nhận ở tab Dự đoán.</p>
        </section>
      ) : (
        <CountPrediction key={game} game={game} />
      )}
    </>
  );
}
