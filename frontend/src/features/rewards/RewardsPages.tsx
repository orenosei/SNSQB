import { useLiveSearch } from "../../lib/useLiveSearch";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { Award, Check, Coins, Flame, Gift, Medal, Trophy } from "lucide-react";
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
  GAME_1_PARTICIPANTS: "Game 1 · Nộp bài ngày mai",
  GAME_2_APPROVED_QUESTIONS: "Game 2 · Duyệt câu hỏi",
  GAME_3_AUTHOR_CONFIDENCE: "Game 3 · Độ tự tin",
  GAME_4_SUBJECT_BANK_SIZE: "Game 4 · Quy mô cuối kỳ",
  GAME_5_REPORT_ERROR: "Game 5 · Thợ săn lỗi",
  GAME_6_LLM_IDENTIFICATION: "Game 6 · Phán đoán AI",
};

function predictionOutcome(item: Prediction): { label: string; tone: string } {
  if (item.status === "PENDING") return { label: "Đang chờ", tone: "status-pending" };
  if (item.status !== "RESOLVED") return { label: "Chưa có trạng thái", tone: "status-unknown" };
  if (item.game_type === "GAME_3_AUTHOR_CONFIDENCE") {
    switch (item.actual_data?.outcome) {
      case "WON": return { label: "Chính xác", tone: "status-approved" };
      case "LOST": return { label: "Chưa chính xác", tone: "status-rejected" };
      case "INSUFFICIENT_RATINGS": return { label: "Chưa đủ đánh giá", tone: "status-unknown" };
      default: return { label: "Đã có kết quả", tone: "status-unknown" };
    }
  }
  if (item.is_correct === true) return { label: "Chính xác", tone: "status-approved" };
  if (item.is_correct === false) return { label: "Chưa chính xác", tone: "status-rejected" };
  return { label: "Đã có kết quả", tone: "status-unknown" };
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

function RewardsSummaryStrip() {
  const checkIn = useQuery({
    queryKey: ["rewards", "/games/check-in"],
    queryFn: ({ signal }) => readRewards<CheckIn>("/games/check-in", signal),
  });
  const shop = useQuery({
    queryKey: ["rewards", "/cosmetics/shop", "summary"],
    queryFn: ({ signal }) =>
      readRewards<{ user_points?: number }>("/cosmetics/shop", signal, { limit: 1 }),
  });
  const myBadges = useQuery({
    queryKey: ["rewards", "/badges/me"],
    queryFn: ({ signal }) => readRewards<unknown[]>("/badges/me", signal),
  });
  const lb = useQuery({
    queryKey: ["rewards", "leaderboard-summary"],
    queryFn: ({ signal }) =>
      readRewards<LeaderboardResponse>("/games/leaderboard", signal, {
        period: "SEMESTER",
        limit: 1,
      }),
  });
  const myRank = lb.data?.my_rank?.rank;
  const streak = checkIn.data?.current_streak ?? 0;
  const coins = shop.data?.user_points;
  const badgeCount = myBadges.data?.length;
  return (
    <div className="rewards-summary-grid" aria-label="Tổng quan thành tích">
      <Link className="rewards-stat-tile" to="/cosmetics">
        <span className="rewards-stat-label">
          <Coins size={14} aria-hidden="true" />
          Xu SQB
        </span>
        <strong className="rewards-stat-value">{coins ?? "—"}</strong>
      </Link>
      <Link className="rewards-stat-tile" to="/rewards?tab=check-in">
        <span className="rewards-stat-label">
          <Flame size={14} aria-hidden="true" />
          Chuỗi
        </span>
        <strong className="rewards-stat-value">{streak} ngày</strong>
      </Link>
      <Link className="rewards-stat-tile" to="/rewards?tab=leaderboard">
        <span className="rewards-stat-label">
          <Trophy size={14} aria-hidden="true" />
          Hạng kỳ
        </span>
        <strong className="rewards-stat-value">
          {myRank && myRank > 0 ? `#${myRank}` : "Chưa có"}
        </strong>
      </Link>
      <Link className="rewards-stat-tile" to="/badges?tab=mine">
        <span className="rewards-stat-label">
          <Award size={14} aria-hidden="true" />
          Huy hiệu
        </span>
        <strong className="rewards-stat-value">{badgeCount ?? "—"}</strong>
      </Link>
    </div>
  );
}

const checkInDays = [
  { day: 1, reward: 1 },
  { day: 2, reward: 1 },
  { day: 3, reward: 1 },
  { day: 4, reward: 1 },
  { day: 5, reward: 1 },
  { day: 6, reward: 1 },
  { day: 7, reward: 5, bonus: true },
];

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
        client.invalidateQueries({ queryKey: ["rewards", "leaderboard-summary"] }),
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
  const streak = Math.max(0, status.data?.current_streak ?? 0);
  const checkedToday = !!status.data?.has_checked_in_today;
  const cycleDay = checkedToday
    ? streak === 0
      ? 0
      : ((streak - 1) % 7) + 1
    : streak % 7;
  const nextClaimDay = checkedToday ? cycleDay : cycleDay + 1;
  const progressPercent = Math.min(100, Math.round((cycleDay / 7) * 100));
  return (
    <section className="checkin-hero">
      <div className="checkin-hero-head">
        <div>
          <h2>Điểm danh chuyên cần 7 ngày</h2>
          <p className="x-post-meta">
            Duy trì chuỗi mỗi ngày để nhận xu SQB và mở thưởng lớn ở ngày thứ 7!
          </p>
        </div>
        <span className="checkin-streak-badge">
          <Flame size={15} aria-hidden="true" />
          {streak} ngày liên tiếp
        </span>
      </div>

      <div className="checkin-days-grid" role="list" aria-label="Mốc thưởng 7 ngày">
        {checkInDays.map((item) => {
          const done = item.day <= cycleDay;
          const isToday = !checkedToday && item.day === nextClaimDay;
          return (
            <div
              key={item.day}
              role="listitem"
              className={`checkin-day ${done ? "checkin-day-done" : ""} ${
                isToday ? "checkin-day-today" : ""
              } ${item.bonus ? "checkin-day-bonus" : ""}`}
            >
              <span className="checkin-day-label">Ngày {item.day}</span>
              {done ? (
                <Check size={18} aria-label="Đã nhận" />
              ) : item.bonus ? (
                <Gift size={18} aria-hidden="true" />
              ) : (
                <Coins size={18} aria-hidden="true" />
              )}
              <span className="checkin-day-reward">+{item.reward} xu</span>
            </div>
          );
        })}
      </div>

      <div className="checkin-progress-wrap">
        <div className="game-section-head">
          <span className="x-post-meta">Tiến độ tới Rương ngày 7</span>
          <strong className="x-post-meta">{cycleDay}/7 ngày</strong>
        </div>
        <div className="checkin-progress-track" aria-hidden="true">
          <div className="checkin-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <button
        className="button button-primary checkin-cta"
        disabled={checkedToday || checkIn.isPending}
        onClick={() => checkIn.mutate()}
      >
        {checkedToday
          ? "Hôm nay bạn đã điểm danh! Hẹn gặp lại ngày mai"
          : checkIn.isPending
            ? "Đang điểm danh…"
            : `Điểm danh nhận +${checkInDays[(nextClaimDay - 1) % 7]?.reward ?? 1} xu`}
      </button>
      {checkedToday &&
        checkIn.isSuccess &&
        checkIn.data?.coin_earned != null && (
          <p role="status" className="notice notice-success">
            Đã nhận +{checkIn.data.coin_earned} xu SQB!
          </p>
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
  const liveSearch = useLiveSearch(keyword, value => setKeyword(value.length >= 2 ? value : ""));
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
          liveSearch(value);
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
      {rank && (
        <p className="surface rewards-panel">
          {rank.rank && rank.rank > 0 ? (
            <>
              Bạn xếp hạng <strong>#{rank.rank}</strong> · {rank.total_points ?? 0} điểm
            </>
          ) : (
            <>
              Bạn <strong>chưa có thứ hạng</strong> · {rank.total_points ?? 0} điểm
            </>
          )}
        </p>
      )}
      {anchor && <button className="text-button" onClick={() => updateScope(String(subjectId ?? ""))}>Về đầu bảng xếp hạng</button>}
      {query.hasPreviousPage && (
        <button className="button button-secondary" disabled={query.isFetching}
          onClick={() => void query.fetchPreviousPage()}>Tải hạng trước</button>
      )}
      <RewardResults query={query} empty="Chưa có dữ liệu xếp hạng">
        {!!entries.length && <ul className="surface rewards-list" aria-label="Bảng xếp hạng">
          {entries.map(entry => {
            const topClass =
              entry.rank === 1
                ? "lb-row-top-1"
                : entry.rank === 2
                  ? "lb-row-top-2"
                  : entry.rank === 3
                    ? "lb-row-top-3"
                    : "";
            return (
              <li
                key={entry.user_id}
                className={`rewards-row ${topClass}`}
                ref={entry.user_id === anchor ? anchorRow : undefined}
                tabIndex={entry.user_id === anchor ? -1 : undefined}
                aria-current={entry.user_id === anchor ? "location" : undefined}
              >
                <span className={`lb-rank-badge ${entry.rank && entry.rank <= 3 ? `lb-rank-${entry.rank}` : ""}`}>
                  {entry.rank === 1 ? (
                    <Trophy size={16} aria-label="Hạng 1" />
                  ) : entry.rank === 2 || entry.rank === 3 ? (
                    <Medal size={16} aria-label={`Hạng ${entry.rank}`} />
                  ) : null}
                  #{entry.rank ?? "—"}
                </span>
                <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
                <Link to={`/users/${entry.user_id}`}>
                  {entry.full_name || "Người dùng"}{entry.is_current_user ? " (Bạn)" : ""}
                </Link>
                <span className="rewards-end"><strong>{entry.total_points ?? 0}</strong> điểm</span>
              </li>
            );
          })}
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
  const [count, setCount] = useState("1");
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
      <section className="surface rewards-panel game-panel-stack">
        <div>
          <h2>Số sinh viên nộp bài ngày mai</h2>
          <p className="x-post-meta">
            Dự đoán số sinh viên sẽ đề xuất câu hỏi trong một lớp học phần. Đặt trước 22:00.
            Kết quả được chốt từ 00:05 sau ngày dự đoán, theo giờ Việt Nam.
          </p>
        </div>
        {classes.isPending ? (
          <Loading label="Đang tải lớp học phần…" />
        ) : classes.isError ? (
          <QueryError
            error={classes.error}
            retry={() => void classes.refetch()}
          />
        ) : !classes.data?.length ? (
          <EmptyState title="Bạn chưa tham gia lớp học phần nào trong học kỳ này" />
        ) : (
          <>
            <div className="game-class-grid" role="group" aria-label="Chọn lớp học phần">
              {classes.data.map((item) => {
                const isSelected = selectedClass?.course_class_id === item.course_class_id;
                const predicted = item.already_predicted === true;
                return (
                  <button
                    key={item.course_class_id}
                    type="button"
                    className="game-class-card"
                    disabled={predicted || prediction.isPending}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelected(String(item.course_class_id));
                      setCount("1");
                      prediction.reset();
                    }}
                  >
                    <div className="game-class-card-top">
                      <span className="game-class-code">
                        {item.class_code || `Lớp #${item.course_class_id}`}
                      </span>
                      {predicted ? (
                        <span className="academic-badge status-approved">
                          Đã đặt{item.predicted_count != null ? ` · ${item.predicted_count} sinh viên` : ""}
                        </span>
                      ) : item.semester ? (
                        <span className="academic-badge">Kỳ {item.semester}</span>
                      ) : null}
                    </div>
                    <strong className="game-class-subject">
                      {item.subject_name || `Lớp ${item.course_class_id}`}
                    </strong>
                    {item.lecturer_name && (
                      <span className="game-class-meta">GV {item.lecturer_name}</span>
                    )}
                  </button>
                );
              })}
            </div>
            {selectedClass && !selectedClass.already_predicted ? (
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
                  Số sinh viên dự đoán ({selectedClass.class_code || selectedClass.subject_name})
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
                <button
                  className="button button-primary"
                  disabled={!canSubmit || prediction.isPending}
                >
                  {prediction.isPending ? "Đang gửi…" : "Gửi dự đoán"}
                </button>
              </form>
            ) : !classes.data.every((item) => item.already_predicted) ? (
              <p className="x-post-meta">Chọn một lớp học phần bên trên để đặt dự đoán.</p>
            ) : null}
          </>
        )}
        {prediction.isSuccess && <p role="status" className="notice notice-success">Đã gửi dự đoán.</p>}
        {prediction.isError && (
          <ErrorNotice message={errorMessage(prediction.error)} />
        )}
      </section>
      <div className="game-section-head">
        <div>
          <h2 className="rewards-section-title">Lịch sử dự đoán</h2>
          <p className="x-post-meta">Ngày đặt và ngày dự đoán của Game 1 hiển thị theo giờ Việt Nam.</p>
        </div>
        <button
          type="button"
          className="button button-secondary"
          disabled={history.isFetching}
          onClick={() => void history.refetch()}
        >
          {history.isFetching ? "Đang tải…" : "Làm mới"}
        </button>
      </div>
      {history.isPending && <Loading label="Đang tải lịch sử dự đoán…" />}
      {history.isError && <QueryError error={history.error} retry={() => void history.refetch()} />}
      {history.isSuccess && !entries.length && <EmptyState title="Bạn chưa có lượt dự đoán nào" />}
        {!!entries.length && (
          <ul className="surface rewards-list">
            {entries.map((item) => {
              const outcome = predictionOutcome(item);
              return (
                <li key={item.prediction_id} className="rewards-row">
                  <div>
                    <strong>
                      {gameNames[item.game_type || ""] || "Dự đoán"}
                    </strong>
                    <div className="muted">
                      Đặt lúc {formatTime(item.created_at)}
                      {item.resolved_at ? ` · Chốt lúc ${formatTime(item.resolved_at)}` : ""}
                    </div>
                    {item.target_date && (
                      <div className="muted">Dự đoán cho ngày {formatDateOnly(item.target_date)}</div>
                    )}
                  </div>
                  <span className={`academic-badge rewards-end ${outcome.tone}`}>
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
        <RewardsSummaryStrip />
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
