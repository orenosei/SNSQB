import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { SearchForm } from "../../components/SearchForm";
import { Avatar } from "../../components/Avatar";
import { Loading, ErrorNotice } from "../../components/Feedback";
import { FieldFeedback } from "../../components/FieldFeedback";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import type { Game1PredictionRequest, LeaderboardEntryDto, LeaderboardResponse, LeaderboardSearchResponse } from "../../lib/contracts/v2";
import { api, ApiError, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, nextCursor, routeId, validId } from "../../lib/cursor";
import { useSubjects } from "../academic/api";
import { MyErrorReports } from "../academic/ErrorReportReview";
import { MoreGames } from "./MoreGames";
import { readRewards } from "./api";
import type { CursorPaginationDto } from "../social/types";

type CheckIn = {
  current_streak?: number;
  has_checked_in_today?: boolean;
  today?: string;
};
type CheckInResult = {
  coin_earned?: number;
  current_streak?: number;
  check_in_date?: string;
};
type PredictionClass = {
  course_class_id: number;
  class_code?: string;
  subject_name?: string;
  lecturer_name?: string;
  semester?: string;
  already_predicted?: boolean;
  predicted_count?: number;
};
const maximumParticipants = 1_000_000;
const validParticipantCount = (n: number) => Number.isInteger(n) && n >= 1 && n <= maximumParticipants;

type Prediction = {
  prediction_id: number;
  game_type?: string;
  status?: string;
  created_at?: string;
  is_correct?: boolean;
  target_date?: string;
  resolved_at?: string;
  actual_data?: { outcome?: unknown };
};


const gameNames: Record<string, string> = {
  GAME_1_PARTICIPANTS: "Số người nộp câu hỏi",
  GAME_2_APPROVED_QUESTIONS: "Số câu hỏi được duyệt",
  GAME_3_AUTHOR_CONFIDENCE: "Tự đánh giá câu hỏi",
  GAME_4_SUBJECT_BANK_SIZE: "Quy mô ngân hàng câu hỏi",
  GAME_5_REPORT_ERROR: "Báo lỗi câu hỏi",
  GAME_6_LLM_IDENTIFICATION: "Nhận diện câu hỏi do AI tạo",
};

function predictionOutcome(item: Prediction) {
  if (item.status === "PENDING") return "Đang chờ kết quả";
  if (item.status !== "RESOLVED") return "Chưa có trạng thái";
  if (item.game_type === "GAME_3_AUTHOR_CONFIDENCE") {
    switch (item.actual_data?.outcome) {
      case "WON": return "Dự đoán đúng";
      case "LOST": return "Dự đoán sai";
      case "INSUFFICIENT_RATINGS": return "Chưa đủ lượt đánh giá";
      default: return "Đã có kết quả";
    }
  }
  if (item.is_correct === true) return "Dự đoán đúng";
  if (item.is_correct === false) return "Dự đoán sai";
  return "Đã có kết quả";
}

export function RewardsTabs({
  tabs,
  active,
  href,
}: {
  tabs: readonly (readonly [string, string])[];
  active: string;
  href: string;
}) {
  return (
    <TabBar
      tabs={tabs.map(([id, label]) => ({
        id,
        label,
        to: `${href}?tab=${id}`,
      }))}
      activeId={active}
      ariaLabel="Các mục trên trang"
    />
  );
}

export function RewardResults({
  query,
  empty,
  children,
}: {
  query: Pick<
    UseInfiniteQueryResult,
    | "isPending"
    | "isError"
    | "error"
    | "refetch"
    | "isFetchNextPageError"
    | "fetchNextPage"
    | "hasNextPage"
    | "isFetchingNextPage"
  >;
  empty: string;
  children: ReactNode;
}) {
  if (query.isPending) return <Loading label="Đang tải dữ liệu…" />;
  return (
    <>
      {children || (!query.isError && <EmptyState title={empty} />)}
      {query.isError && (
        <QueryError
          error={query.error}
          retry={() =>
            void (query.isFetchNextPageError
              ? query.fetchNextPage()
              : query.refetch())
          }
        />
      )}
      <LoadMore
        hasNext={!!query.hasNextPage}
        pending={query.isFetchingNextPage}
        load={() => void query.fetchNextPage()}
      />
    </>
  );
}

function CheckInPanel() {
  const client = useQueryClient();
  const path = "/games/check-in";
  const queryKey = ["rewards", path];
  const status = useQuery({
    queryKey,
    queryFn: ({ signal }) => readRewards<CheckIn>(path, signal),
  });
  const checkIn = useMutation({
    mutationFn: async () =>
      unwrap(await api.post<ApiEnvelope<CheckInResult>>(path)),
    onSuccess: async (data) => {
      client.setQueryData<CheckIn>(queryKey, (status) => ({
        ...status,
        today: data?.check_in_date ?? status?.today,
        current_streak: data?.current_streak ?? status?.current_streak,
        has_checked_in_today: true,
      }));
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: ["rewards", "/cosmetics/shop"] }),
        client.invalidateQueries({ queryKey: ["profile", "me"] }),
        client.invalidateQueries({ queryKey: ["rewards", "/badges/me"] }),
        client.invalidateQueries({ queryKey: ["rewards", "leaderboard"] }),
      ]);
    },
    onError: () => void client.invalidateQueries({ queryKey }),
  });
  if (status.isPending)
    return <Loading label="Đang tải trạng thái điểm danh…" />;
  if (status.isError)
    return (
      <QueryError error={status.error} retry={() => void status.refetch()} />
    );
  return (
    <section className="surface rewards-panel">
      <h2>Điểm danh hằng ngày</h2>
      <p>Chuỗi hiện tại: {status.data?.current_streak ?? 0} ngày</p>
      <button
        className="button button-primary"
        disabled={status.data?.has_checked_in_today || checkIn.isPending}
        onClick={() => checkIn.mutate()}
      >
        {status.data?.has_checked_in_today
          ? "Đã điểm danh hôm nay"
          : checkIn.isPending
            ? "Đang điểm danh…"
            : "Điểm danh"}
      </button>
      {status.data?.has_checked_in_today &&
        checkIn.isSuccess &&
        checkIn.data?.coin_earned != null && (
          <p role="status">Đã nhận {checkIn.data.coin_earned} xu.</p>
        )}
      {checkIn.isError && <ErrorNotice message={errorMessage(checkIn.error)} />}
    </section>
  );
}

function Leaderboard() {
  const [params, setParams] = useSearchParams();
  const subjectId = routeId(params.get("subject") ?? undefined);
  const anchor = routeId(params.get("anchor") ?? undefined);
  const subjects = useSubjects();
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [searchError, setSearchError] = useState("");
  const filters = subjectId ? { period: "SUBJECT", subject_id: subjectId } : { period: "SEMESTER" };
  const query = useInfiniteQuery({
    queryKey: ["rewards", "leaderboard", filters, anchor],
    initialPageParam: {} as { after?: number; before?: number },
    queryFn: ({ pageParam, signal }) => readRewards<LeaderboardResponse>(
      "/games/leaderboard", signal,
      { ...filters, ...pageParam, limit: 20,
        anchor_user_id: pageParam.after === undefined && pageParam.before === undefined ? anchor : undefined },
    ),
    getNextPageParam: (last, _pages, pageParam) => {
      const after = nextCursor(last, pageParam.after);
      return after === undefined ? undefined : { after };
    },
    getPreviousPageParam: (first, _pages, pageParam) => {
      const before = first.pagination?.before;
      return first.pagination?.has_prev && Number.isSafeInteger(before) && before !== pageParam.before ?
        { before } : undefined;
    },
  });
  const search = useInfiniteQuery({
    queryKey: ["rewards", "leaderboard-search", filters, keyword],
    enabled: !!keyword,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => readRewards<LeaderboardSearchResponse>(
      "/games/leaderboard/search", signal, { ...filters, q: keyword, after: pageParam },
    ),
    getNextPageParam: (last, _pages, _cursor, cursors) =>
      last.after && !cursors.includes(last.after) ? last.after : undefined,
  });
  const entries = rankingEntries(query.data?.pages);
  const matches = rankingEntries(search.data?.pages);
  const rank = query.data?.pages.find(page => page.my_rank)?.my_rank;
  const anchorRow = useRef<HTMLLIElement>(null);
  const hasAnchor = anchor !== undefined && entries.some(entry => entry.user_id === anchor);
  useEffect(() => {
    if (hasAnchor) anchorRow.current?.focus();
  }, [anchor, hasAnchor]);

  function updateScope(subject: string, userId?: number) {
    const next = new URLSearchParams(params);
    if (subject) next.set("subject", subject);
    else next.delete("subject");
    if (userId) next.set("anchor", String(userId));
    else next.delete("anchor");
    setParams(next);
  }
  return (
    <>
      <div className="rewards-filter">
        <span>Phạm vi xếp hạng</span>
        <SelectMenu ariaLabel="Phạm vi xếp hạng" value={String(subjectId ?? "")}
          onChange={subject => { setDraft(""); setKeyword(""); setSearchError(""); updateScope(subject); }}
          options={[
            { value: "", label: "Toàn học kỳ" },
            ...(subjects.data ?? []).filter(item => validId(item.subject_id)).map(item => ({
              value: String(item.subject_id), label: item.name || `Môn học #${item.subject_id}`,
            })),
          ]} />
      </div>
      {subjects.isError && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
      <SearchForm
        label="Tìm thành viên trong bảng xếp hạng"
        placeholder="Tìm theo tên hoặc mã người dùng (tối thiểu 2 ký tự)"
        value={draft}
        onChange={(value) => {
          setDraft(value);
          if (searchError && (!value.trim() || value.trim().length >= 2)) {
            setSearchError("");
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = draft.trim();
          if (!trimmed) {
            setSearchError("");
            setKeyword("");
            return;
          }
          if (trimmed.length < 2) {
            setKeyword("");
            setSearchError("Vui lòng nhập ít nhất 2 ký tự để tìm thành viên trong bảng xếp hạng.");
            return;
          }
          setSearchError("");
          setKeyword(trimmed);
        }}
      />
      <FieldFeedback id="leaderboard-search-error" message={searchError || undefined} />
      {keyword && (
        <section aria-label="Kết quả tìm thành viên" className="surface rewards-panel">
          <RewardResults query={search} empty="Không tìm thấy thành viên trong phạm vi này">
            {matches.length > 0 && <ul className="rewards-list">
              {matches.map(entry => (
                <li key={entry.user_id} className="rewards-row">
                  <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
                  <span>{entry.full_name || "Người dùng"}</span>
                  <button className="text-button rewards-end"
                    aria-label={`Định vị ${entry.full_name || "người dùng"}`}
                    onClick={() => { updateScope(String(subjectId ?? ""), entry.user_id); setKeyword(""); }}>
                    Định vị
                  </button>
                </li>
              ))}
            </ul>}
          </RewardResults>
        </section>
      )}
      {rank?.rank != null && <p className="surface rewards-panel">
        Bạn xếp hạng <strong>{rank.rank}</strong> · {rank.total_points ?? 0} điểm
      </p>}
      {anchor && <button className="text-button" onClick={() => updateScope(String(subjectId ?? ""))}>Về đầu bảng xếp hạng</button>}
      {query.hasPreviousPage && (
        <button className="button button-secondary" disabled={query.isFetching}
          onClick={() => void query.fetchPreviousPage()}>Tải hạng trước</button>
      )}
      <RewardResults query={query} empty="Chưa có dữ liệu xếp hạng">
        {!!entries.length && <ul className="surface rewards-list" aria-label="Bảng xếp hạng">
          {entries.map(entry => (
            <li key={entry.user_id} className="rewards-row"
              ref={entry.user_id === anchor ? anchorRow : undefined}
              tabIndex={entry.user_id === anchor ? -1 : undefined}
              aria-current={entry.user_id === anchor ? "location" : undefined}>
              <strong>#{entry.rank ?? "—"}</strong>
              <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
              <Link to={`/users/${entry.user_id}`}>
                {entry.full_name || "Người dùng"}{entry.is_current_user ? " (Bạn)" : ""}
              </Link>
              <span className="rewards-end">{entry.total_points ?? 0} điểm</span>
            </li>
          ))}
        </ul>}
      </RewardResults>
      {anchor && query.isSuccess && !hasAnchor && (
        <p role="status">Thành viên này không có vị trí trong dữ liệu xếp hạng hiện tại.</p>
      )}
    </>
  );
}

function rankingEntries(pages?: { entries?: LeaderboardEntryDto[] }[]) {
  const entries = new Map<number, LeaderboardEntryDto & { user_id: number }>();
  for (const page of pages ?? []) {
    for (const entry of page.entries ?? []) {
      if (validId(entry.user_id)) entries.set(entry.user_id, { ...entry, user_id: entry.user_id });
    }
  }
  return [...entries.values()];
}

function Predictions() {
  const client = useQueryClient();
  const [selected, setSelected] = useState("");
  const [count, setCount] = useState("");
  const path = "/games/prediction/game-1/classes";
  const queryKey = ["rewards", path];
  const classes = useQuery({
    queryKey,
    queryFn: ({ signal }) => readRewards<PredictionClass[]>(path, signal),
  });
  const [params, setParams] = useSearchParams();
  const before = routeId(params.get("before") || undefined);
  const after = before ? undefined : routeId(params.get("after") || undefined);
  const history = useQuery({
    queryKey: ["rewards", "/games/my-predictions", before, after],
    queryFn: ({ signal }) => readRewards<{ contents?: Prediction[]; pagination?: CursorPaginationDto }>(
      "/games/my-predictions", signal, { before, after, limit: 20 },
    ),
  });
  const entries = [...new Map((history.data?.contents || []).map((item) => [item.prediction_id, item])).values()];
  const pagination = history.data?.pagination;
  function changePage(direction: "before" | "after", cursor: number) {
    const next = new URLSearchParams(params);
    next.delete("before");
    next.delete("after");
    next.set(direction, String(cursor));
    setParams(next);
  }
  const selectedClass = classes.data?.find(
    (item) => item.course_class_id === routeId(selected),
  );
  const prediction = useMutation({
    mutationFn: async (payload: Game1PredictionRequest) => {
      if (!validParticipantCount(payload.predicted_count))
        throw new ApiError("Số người dự đoán phải là số nguyên từ 1 đến 1.000.000.");
      return unwrap(
        await api.post<ApiEnvelope<Prediction>>(
          "/games/prediction/participants",
          payload,
        ),
      );
    },
    onSuccess: async () => {
      setCount("");
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({
          queryKey: ["rewards", "/games/my-predictions"],
        }),
      ]);
    },
    onError: () => void client.invalidateQueries({ queryKey }),
  });
  const predictedCount = Number(count);
  const canSubmit =
    selectedClass &&
    !selectedClass.already_predicted && !prediction.isSuccess &&
    validParticipantCount(predictedCount);
  return (
    <>
      <section className="surface rewards-panel">
        <h2>Dự đoán số người nộp câu hỏi</h2>
        <p className="x-post-meta">Dự đoán cho ngày mai · Hạn gửi 22:00 · Sai số ±5% theo đề bài</p>
        {classes.isPending ? (
          <Loading label="Đang tải lớp học phần…" />
        ) : classes.isError ? (
          <QueryError
            error={classes.error}
            retry={() => void classes.refetch()}
          />
        ) : !classes.data?.length ? (
          <p>Chưa có lớp học phần để dự đoán.</p>
        ) : (
          <form
            className="rewards-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSubmit && !prediction.isPending)
                prediction.mutate({
                  course_class_id: selectedClass.course_class_id,
                  predicted_count: predictedCount,
                });
            }}
          >
            <label>
              Lớp học phần
              <SelectMenu
                ariaLabel="Lớp học phần"
                value={selected}
                disabled={prediction.isPending}
                onChange={(value) => {
                  setSelected(value);
                  setCount("");
                  prediction.reset();
                }}
                options={[
                  { value: "", label: "Chọn lớp" },
                  ...classes.data.map((item) => ({
                    value: String(item.course_class_id),
                    label: [item.class_code, item.subject_name, item.semester]
                      .filter(Boolean)
                      .join(" · ") || `Lớp ${item.course_class_id}`,
                  })),
                ]}
              />
            </label>
            {selectedClass?.already_predicted ? (
              <p>
                Đã dự đoán
                {selectedClass.predicted_count != null
                  ? ` ${selectedClass.predicted_count} người`
                  : ""}
                .
              </p>
            ) : (
              <label>
                Số người dự đoán
                <input
                  type="number"
                  min="1"
                  max={maximumParticipants}
                  required
                  value={count}
                  disabled={prediction.isPending}
                  onChange={(event) => setCount(event.target.value)}
                />
              </label>
            )}
            <button
              className="button button-primary"
              disabled={!canSubmit || prediction.isPending}
            >
              {prediction.isPending ? "Đang gửi…" : "Gửi dự đoán"}
            </button>
          </form>
        )}
        {prediction.isSuccess && <p role="status">Đã gửi dự đoán.</p>}
        {prediction.isError && (
          <ErrorNotice message={errorMessage(prediction.error)} />
        )}
      </section>
      <h2 className="rewards-section-title">Lịch sử dự đoán</h2>
      {history.isPending && <Loading label="Đang tải lịch sử dự đoán…" />}
      {history.isError && <QueryError error={history.error} retry={() => void history.refetch()} />}
      {history.isSuccess && !entries.length && <EmptyState title="Bạn chưa có dự đoán" />}
        {!!entries.length && (
          <ul className="surface rewards-list">
            {entries.map((item) => (
              <li key={item.prediction_id} className="rewards-row">
                <div>
                  <strong>
                    {gameNames[item.game_type || ""] || "Dự đoán"}
                  </strong>
                  <div className="muted">{formatTime(item.created_at)}</div>
                  {item.target_date && <div className="muted">Ngày dự đoán {formatTime(item.target_date)}</div>}
                  {item.resolved_at && <div className="muted">Kết toán {formatTime(item.resolved_at)}</div>}
                </div>
                <span className="rewards-end">
                  {predictionOutcome(item)}
                </span>
              </li>
            ))}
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

const tabs = [
  ["check-in", "Điểm danh"],
  ["leaderboard", "Xếp hạng"],
  ["predictions", "Dự đoán"],
  ["games", "Minigame"],
  ["error-reports", "Báo lỗi của tôi"],
] as const;

export function RewardsPage() {
  const [params] = useSearchParams();
  const active =
    tabs.find(([id]) => id === params.get("tab"))?.[0] || "check-in";
  return (
    <div className="x-feed-page">
      <StickyHeader title="Hoạt động &amp; Thành tích">
        <RewardsTabs tabs={tabs} active={active} href="/rewards" />
      </StickyHeader>
      <div className="x-rewards-body rewards-page">
        {active === "check-in" ? (
          <CheckInPanel />
        ) : active === "leaderboard" ? (
          <Leaderboard />
        ) : active === "predictions" ? (
          <Predictions />
        ) : active === "error-reports" ? (
          <MyErrorReports />
        ) : (
          <MoreGames />
        )}
      </div>
    </div>
  );
}
