import { useState } from "react";
import { CalendarDays, History, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { routeId, validId } from "../../lib/cursor";
import type { CursorPaginationDto } from "../social/types";
import { readRewards } from "./api";

export type Prediction = {
  prediction_id: number;
  game_type?: string;
  status?: string;
  created_at?: string;
  is_correct?: boolean;
  target_date?: string;
  resolved_at?: string;
  target_id?: number;
  prediction_data?: Record<string, unknown>;
  actual_data?: Record<string, unknown>;
};


const gameNames: Record<string, string> = {
  GAME_1_PARTICIPANTS: "Nộp bài ngày mai",
  GAME_2_APPROVED_QUESTIONS: "Dự đoán số câu được duyệt",
  GAME_3_AUTHOR_CONFIDENCE: "Độ tự tin của tác giả",
  GAME_4_SUBJECT_BANK_SIZE: "Quy mô ngân hàng câu hỏi",
  GAME_5_REPORT_ERROR: "Thợ săn lỗi",
  GAME_6_LLM_IDENTIFICATION: "Phán đoán AI",
};

export function predictionOutcome(item: Prediction): { label: string; tone: string } {
  if (item.status === "PENDING") return { label: "Đang chờ", tone: "status-pending" };
  if (item.status !== "RESOLVED") return { label: "Chưa có trạng thái", tone: "status-unknown" };
  if (item.game_type === "GAME_3_AUTHOR_CONFIDENCE") {
    switch (item.actual_data?.outcome) {
      case "WON": return { label: "Chính xác", tone: "status-approved" };
      case "LOST": return { label: "Chưa chính xác", tone: "status-rejected" };
      case "INSUFFICIENT_RATINGS": return { label: "Chưa đủ dữ liệu", tone: "status-unknown" };
      default: return { label: "Đã có kết quả", tone: "status-unknown" };
    }
  }
  if (item.is_correct === true) return { label: "Chính xác", tone: "status-approved" };
  if (item.is_correct === false) return { label: "Chưa chính xác", tone: "status-rejected" };
  return { label: "Đã có kết quả", tone: "status-unknown" };
}

const historyTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Chưa rõ" : historyTime.format(date);
}

function formatDateOnly(value?: string) {
  if (!value) return "Chưa rõ";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

export function usePredictionHistory(before?: number, after?: number, enabled = true) {
  return useQuery({
    queryKey: ["rewards", "/games/my-predictions", before, after],
    queryFn: ({ signal }) => readRewards<{ contents?: Prediction[]; pagination?: CursorPaginationDto }>(
      "/games/my-predictions", signal, { before, after, limit: 20 },
    ),
    enabled,
  });
}

function numberField(data: Record<string, unknown> | undefined, ...keys: string[]) {
  const value = keys.map(key => data?.[key]).find(value => typeof value === "number" && Number.isFinite(value));
  return typeof value === "number" ? new Intl.NumberFormat("vi-VN").format(value) : undefined;
}

function PredictionDetails({ item }: { item: Prediction }) {
  const predicted = item.prediction_data;
  const actual = item.status === "RESOLVED" ? item.actual_data : undefined;
  const fields: [string, string | undefined][] = [];
  switch (item.game_type) {
    case "GAME_1_PARTICIPANTS":
      fields.push(["Dự đoán", numberField(predicted, "predictedCount", "predicted_count")], ["Thực tế", numberField(actual, "actualCount", "actual_count")]);
      break;
    case "GAME_2_APPROVED_QUESTIONS":
      fields.push(
        ["Dự đoán AI", numberField(predicted, "predictedLlmCount", "predicted_llm_count")],
        ["Dự đoán tự biên soạn", numberField(predicted, "predictedHumanCount", "predicted_human_count")],
        ["Đã duyệt từ AI", numberField(actual, "actualLlmCount", "actual_llm_count")],
        ["Đã duyệt tự biên soạn", numberField(actual, "actualHumanCount", "actual_human_count")],
      );
      break;
    case "GAME_3_AUTHOR_CONFIDENCE":
      fields.push(["Số câu khớp", numberField(actual, "matchedQuestions")], ["Số câu chênh lệch", numberField(actual, "nonMatchingQuestions")]);
      break;
    case "GAME_4_SUBJECT_BANK_SIZE":
      fields.push(["Dự đoán", numberField(predicted, "predictedBankSize", "predicted_bank_size")], ["Thực tế", numberField(actual, "actualBankSize", "actual_bank_size")]);
      break;
    case "GAME_6_LLM_IDENTIFICATION": {
      const selected = predicted?.selectedLlmQuestionIds ?? predicted?.selected_llm_question_ids;
      if (Array.isArray(selected)) fields.push(["Số câu đã chọn", String(selected.length)]);
      break;
    }
  }
  const values = fields.filter(([, value]) => value !== undefined).map(([label, value]) => `${label} ${value}`);
  return values.length ? <p className="muted">{values.join(" · ")}</p> : null;
}

export function ChallengeHistory() {
  const [params, setParams] = useSearchParams();
  const before = routeId(params.get("before") || undefined);
  const after = before ? undefined : routeId(params.get("after") || undefined);
  const history = usePredictionHistory(before, after);
  const entries = [...new Map((history.data?.contents || []).map((item) => [item.prediction_id, item])).values()];
  const [game, setGame] = useState("");
  const [status, setStatus] = useState("");
  const visible = entries.filter(item => (!game || item.game_type === game) && (!status || item.status === status));
  const pagination = history.data?.pagination;
  function changePage(direction: "before" | "after", cursor: number) {
    const next = new URLSearchParams(params);
    next.delete("before");
    next.delete("after");
    next.set(direction, String(cursor));
    setParams(next);
  }
  return (
    <>
      <div className="game-section-head reward-history-heading">
        <h2><History size={24} aria-hidden="true" /> Lịch sử thử thách</h2>
        <button
          type="button"
          className="button button-secondary"
          disabled={history.isFetching}
          onClick={() => void history.refetch()}
        >
          <RefreshCw size={16} aria-hidden="true" /> {history.isFetching ? "Đang tải…" : "Làm mới"}
        </button>
      </div>
      <div className="reward-toolbar">
        <SelectMenu variant="compact" ariaLabel="Loại thử thách" value={game} onChange={setGame}
          options={[{ value: "", label: "Mọi thử thách" }, ...Object.entries(gameNames).map(([value, label]) => ({ value, label }))]} />
        <SelectMenu variant="compact" ariaLabel="Trạng thái thử thách" value={status} onChange={setStatus}
          options={[{ value: "", label: "Mọi trạng thái" }, { value: "PENDING", label: "Đang chờ" }, { value: "RESOLVED", label: "Đã có kết quả" }]} />
      </div>
      {(game || status) && <small className="muted">Bộ lọc áp dụng cho trang hiện tại.</small>}
      {history.isPending && <Loading label="Đang tải lịch sử dự đoán…" />}
      {history.isError && <QueryError error={history.error} retry={() => void history.refetch()} />}
      {history.isSuccess && !visible.length && <EmptyState title={entries.length ? "Trang này không có lượt phù hợp" : "Chưa có lượt tham gia"} />}
        {!!visible.length && (
          <ul className="reward-history-list" aria-label="Các lượt tham gia thử thách">
            {visible.map((item) => {
              const outcome = predictionOutcome(item);
              return (
                <li key={item.prediction_id} className="surface reward-history-entry">
                  <span className="reward-icon"><CalendarDays size={21} aria-hidden="true" /></span>
                  <div className="reward-history-details">
                    <strong>
                      {gameNames[item.game_type || ""] || "Dự đoán"}
                    </strong>
                    {(item.created_at || item.resolved_at) && (
                      <div className="muted reward-history-dates">
                        {item.created_at && <span>Tham gia {formatTime(item.created_at)}</span>}
                        {item.resolved_at && <span>Chốt lúc {formatTime(item.resolved_at)}</span>}
                      </div>
                    )}
                    {item.target_date && item.game_type === "GAME_1_PARTICIPANTS" && (
                      <div className="muted">Dự đoán cho ngày {formatDateOnly(item.target_date)}</div>
                    )}
                    <PredictionDetails item={item} />
                  </div>
                  <span className={`academic-badge reward-history-status ${outcome.tone}`}>
                    {outcome.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      <div className="inline-actions">
        {pagination?.has_prev && validId(pagination.before) && pagination.before !== before && (
          <button type="button" className="button button-secondary" onClick={() => changePage("before", pagination.before!)}>Trang trước</button>
        )}
        {pagination?.has_next && validId(pagination.after) && pagination.after !== after && (
          <button type="button" className="button button-secondary" onClick={() => changePage("after", pagination.after!)}>Trang sau</button>
        )}
      </div>
    </>
  );
}
