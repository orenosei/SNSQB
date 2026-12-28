import { useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { ArrowLeft, Award, Check, Coins, Crown, Flame, Gift, History, LayoutDashboard, Medal, ShoppingBag, Target, Trophy } from "lucide-react";
import { SearchForm } from "../../components/SearchForm";
import { Avatar } from "../../components/Avatar";
import { Loading, ErrorNotice } from "../../components/Feedback";
import { FieldFeedback } from "../../components/FieldFeedback";
import {
  EmptyState,
  QueryError,
} from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import type { Game1PredictionRequest, LeaderboardEntryDto, LeaderboardResponse, LeaderboardSearchResponse } from "../../lib/contracts/v2";
import { api, ApiError, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, nextCursor, routeId, validId } from "../../lib/cursor";
import { useSubjects } from "../academic/api";
import { MoreGames, challenges } from "./MoreGames";
import { BadgeCollection } from "./BadgePages";
import { CosmeticsCollection } from "./CosmeticsPage";
import { RewardResults } from "./RewardResults";
import { useProfile } from "../profile/api";
import type { UserBadgeResponseDto } from "../../lib/contracts/v2";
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
    queryFn: ({ signal }) => readRewards<UserBadgeResponseDto[]>("/badges/me", signal),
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
  const streak = checkIn.data?.current_streak;
  const coins = shop.data?.user_points;
  const badgeCount = myBadges.data?.length;
  const stats = [
    { label: "Xu SQB", value: coins, to: "/rewards?tab=shop", icon: Coins, tone: "gold" },
    { label: "Chuỗi điểm danh", value: streak == null ? undefined : `${streak} ngày`, to: "#check-in", icon: Flame, tone: "orange" },
    { label: "Hạng học kỳ", value: myRank && myRank > 0 ? `#${myRank}` : lb.isSuccess ? "Chưa có" : undefined, to: "/rewards?tab=leaderboard", icon: Trophy, tone: "blue" },
    { label: "Huy hiệu đã đạt", value: badgeCount, to: "/rewards?tab=badges", icon: Award, tone: "purple" },
  ];
  return (
    <div className="rewards-summary-grid" aria-label="Tổng quan thành tích">
      {stats.map(({ label, value, to, icon: Icon, tone }) => (
        <Link key={label} className="rewards-stat-tile" data-reward-tone={tone} to={to}>
          <span className="reward-icon"><Icon size={19} aria-hidden="true" /></span>
          <strong className="rewards-stat-value">{value ?? "—"}</strong>
          <span className="rewards-stat-label">{label}</span>
        </Link>
      ))}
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
    <section id="check-in" className="checkin-hero">
      <div className="game-section-head">
        <h2>Điểm danh hằng ngày</h2>
        {checkedToday ? (
          <span className="checkin-complete"><Check size={17} aria-hidden="true" /> Đã điểm danh hôm nay</span>
        ) : (
          <button type="button" className="button button-primary" disabled={checkIn.isPending} onClick={() => checkIn.mutate()}>
            {checkIn.isPending ? "Đang điểm danh…" : "Điểm danh ngay"}
          </button>
        )}
      </div>

      <div className="checkin-days-grid" role="list" aria-label="Mốc thưởng 7 ngày">
        {checkInDays.map((item) => {
          const done = item.day <= cycleDay;
          const isToday = item.day === nextClaimDay;
          return (
            <div
              key={item.day}
              role="listitem"
              aria-current={isToday ? "date" : undefined}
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
          <span className="x-post-meta">Tiến độ chuỗi</span>
          <strong className="x-post-meta">{cycleDay}/7 ngày</strong>
        </div>
        <div className="checkin-progress-track" aria-hidden="true">
          <div className="checkin-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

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
  const me = useProfile().data;
  const [params, setParams] = useSearchParams();
  const subjectId = routeId(params.get("subject") ?? undefined);
  const anchor = routeId(params.get("anchor") ?? undefined);
  const [scope, setScope] = useState(subjectId ? "subject" : "semester");
  const bySubject = subjectId !== undefined || scope === "subject";
  const subjects = useSubjects(bySubject);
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
  const podium = [2, 1, 3].map(place => entries.find(entry => entry.rank === place));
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
      <div className="reward-toolbar">
      <SearchForm
        compact searchInput aria-describedby={searchError ? "leaderboard-search-error" : undefined}
        label="Tìm thành viên trong bảng xếp hạng"
        placeholder="Tìm theo tên hoặc mã người dùng"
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
        <SelectMenu variant="compact" ariaLabel="Phạm vi xếp hạng" value={bySubject ? "subject" : "semester"}
          onChange={value => {
            setScope(value);
            if (value === "semester") { setDraft(""); setKeyword(""); setSearchError(""); updateScope(""); }
          }}
          options={[{ value: "semester", label: "Toàn học kỳ" }, { value: "subject", label: "Theo môn học" }]} />
        {bySubject && <SelectMenu variant="compact" ariaLabel="Môn học xếp hạng" value={String(subjectId ?? "")}
          disabled={subjects.isPending}
          onChange={subject => { setDraft(""); setKeyword(""); setSearchError(""); updateScope(subject); }}
          options={[
            { value: "", label: "Chọn môn học" },
            ...(subjects.data ?? []).filter(item => validId(item.subject_id)).map(item => ({
              value: String(item.subject_id), label: item.name || `Môn học #${item.subject_id}`,
            })),
          ]} />}
      </div>
      {bySubject && subjects.isError && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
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
        <section className="surface rewards-panel reward-my-rank" aria-label="Vị trí của tôi">
          <Avatar name={me?.full_name} url={me?.avatar_url} frame={me?.frame_url} />
          <div><span>Vị trí của tôi</span><strong>{rank.rank && rank.rank > 0 ? `#${rank.rank}` : "Chưa có thứ hạng"}</strong></div>
          {rank.total_points != null && <span className="rewards-end"><strong>{rank.total_points}</strong> điểm</span>}
        </section>
      )}
      {podium.some(Boolean) && (
        <div className="reward-podium" aria-label="Bục vinh danh">
          {podium.map((entry, index) => entry ? (
            <Link className="surface reward-podium-place" data-place={entry.rank} key={entry.user_id} to={`/users/${entry.user_id}`}>
              <span className="reward-podium-medal">{entry.rank === 1 ? <Crown size={18} aria-hidden="true" /> : <Medal size={16} aria-hidden="true" />} #{entry.rank}</span>
              <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
              <strong>{entry.full_name || "Người dùng"}</strong>
              {entry.total_points != null && <span>{entry.total_points} điểm</span>}
            </Link>
          ) : <div key={index} aria-hidden="true" />)}
        </div>
      )}
      {anchor && <button className="text-button" onClick={() => updateScope(String(subjectId ?? ""))}>Về đầu bảng xếp hạng</button>}
      {query.hasPreviousPage && (
        <button className="button button-secondary" disabled={query.isFetching}
          onClick={() => void query.fetchPreviousPage()}>Tải hạng trước</button>
      )}
      <RewardResults query={query} empty="Chưa có dữ liệu xếp hạng">
        {!!entries.length && <ul className="surface rewards-list reward-rank-list" aria-label="Bảng xếp hạng">
          <li className="rewards-row reward-rank-head" aria-hidden="true"><span>Hạng</span><span>Thành viên</span><span className="rewards-end">Điểm</span></li>
          {entries.map(entry => {
            return (
              <li
                key={entry.user_id}
                className="rewards-row" data-current-user={entry.is_current_user || undefined}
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
                <Link className="reward-ranked-user" to={`/users/${entry.user_id}`}>
                  <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
                  <span>{entry.full_name || "Người dùng"}{entry.is_current_user ? " (Bạn)" : ""}</span>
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
