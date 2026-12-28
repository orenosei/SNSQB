import { useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  type InfiniteData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { ListOrdered, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, CalendarCheck, Check, Clock3, Coins, Flame, Gift, History, LayoutDashboard, Medal, ShoppingBag, Target, Trophy } from "lucide-react";
import { SearchForm } from "../../components/SearchForm";
import { Avatar, imageUrl } from "../../components/Avatar";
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
import { LeaderboardPodium, leaderboardPoints, podiumPlaces } from "./LeaderboardPodium";
import { MoreGames, challenges } from "./MoreGames";
import { BadgeCollection } from "./BadgePages";
import { CosmeticsCollection } from "./CosmeticsPage";
import { RewardResults } from "./RewardResults";
import { useProfile } from "../profile/api";
import type { UserBadgeResponseDto } from "../../lib/contracts/v2";
import { readRewards, useRewardBalance } from "./api";
import { ChallengeHistory, type Prediction } from "./ChallengeHistory";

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

function RewardsOverview() {
  const checkIn = useQuery({
    queryKey: ["rewards", "/games/check-in"],
    queryFn: ({ signal }) => readRewards<CheckIn>("/games/check-in", signal),
  });
  const shop = useRewardBalance();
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
  const recent = (myBadges.data ?? [])
    .filter(badge => validId(badge.badge_id) && Number.isFinite(Date.parse(badge.earned_at ?? "")))
    .sort((a, b) => Date.parse(b.earned_at!) - Date.parse(a.earned_at!))
    .slice(0, 3);
  const stats = [
    { label: "Xu SQB", value: coins, to: "/rewards?tab=shop", icon: Coins, tone: "gold" },
    { label: "Chuỗi điểm danh", value: streak == null ? undefined : `${streak} ngày`, to: "#check-in", icon: Flame, tone: "orange" },
    { label: "Hạng học kỳ", value: myRank && myRank > 0 ? `#${myRank}` : lb.isSuccess ? "Chưa có" : undefined, to: "/rewards?tab=leaderboard", icon: Trophy, tone: "blue" },
    { label: "Huy hiệu đã đạt", value: badgeCount, to: "/rewards?tab=badges", icon: Award, tone: "purple" },
  ];
  return (
    <>
      <CheckInPanel />
      <div className="rewards-summary-grid" aria-label="Tổng quan thành tích">
        {stats.map(({ label, value, to, icon: Icon, tone }) => (
          <Link key={label} className="rewards-stat-tile" data-reward-tone={tone} to={to} reloadDocument={to.startsWith("#")}>
            <Icon className="reward-stat-watermark" aria-hidden="true" />
            <span className="reward-stat-top">
              <span className="reward-icon"><Icon size={30} aria-hidden="true" /></span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </span>
            <strong className="rewards-stat-value">{value ?? "—"}</strong>
            <span className="rewards-stat-label">{label}</span>
          </Link>
        ))}
      </div>
      {!!recent.length && <section className="surface rewards-panel reward-recent">
        <h2>Huy hiệu gần đây</h2>
        <ul className="rewards-list">
          {recent.map(badge => {
            const icon = imageUrl(badge.icon_url);
            return <li key={badge.badge_id}>
              <Link to={`/badges/${badge.badge_id}`}>
                <span className="reward-icon" data-reward-tone="purple">
                  {icon ? <img src={icon} alt="" loading="lazy" /> : <Award size={18} aria-hidden="true" />}
                </span>
                <span><strong>{badge.name || "Huy hiệu"}</strong><small>{formatTime(badge.earned_at)}</small></span>
              </Link>
            </li>;
          })}
        </ul>
      </section>}
    </>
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
    <section id="check-in" className="checkin-hero" aria-labelledby="check-in-title">
      <div className="checkin-header">
        <div className="checkin-identity">
          <span className="checkin-emblem"><Flame size={36} aria-hidden="true" /></span>
          <div>
            <h2 id="check-in-title">Điểm danh hằng ngày</h2>
            <p><strong>{streak}</strong> ngày liên tiếp</p>
          </div>
        </div>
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
              <span className="checkin-day-node">
                {item.bonus ? <Gift size={27} aria-hidden="true" /> : done ? <Check size={20} aria-hidden="true" /> : <Coins size={18} aria-hidden="true" />}
                {item.bonus && done && <Check className="checkin-bonus-check" size={14} aria-hidden="true" />}
              </span>
              <span className="checkin-day-label">Ngày {item.day}</span>
              <span className="checkin-day-reward">+{item.reward} xu</span>
              {done && <span className="sr-only">Đã nhận</span>}
            </div>
          );
        })}
      </div>

      <div className="checkin-progress-wrap">
        <div className="game-section-head">
          <span className="x-post-meta">Tiến độ chuỗi</span>
          <strong>{cycleDay}/7 ngày</strong>
        </div>
        <div className="checkin-progress-track" role="progressbar" aria-label="Tiến độ chuỗi" aria-valuemin={0} aria-valuemax={7} aria-valuenow={cycleDay}>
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
  const client = useQueryClient();
  const me = useProfile().data;
  const [params, setParams] = useSearchParams();
  const subjectId = routeId(params.get("subject") ?? undefined);
  const anchor = routeId(params.get("anchor") ?? undefined);
  const [chooseSubject, setChooseSubject] = useState(false);
  const bySubject = subjectId !== undefined || chooseSubject;
  const waitingForSubject = bySubject && subjectId === undefined;
  const subjects = useSubjects(bySubject);
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [searchError, setSearchError] = useState("");
  const filters = subjectId ? { period: "SUBJECT", subject_id: subjectId } : { period: "SEMESTER" };
  const query = useInfiniteQuery({
    queryKey: ["rewards", "leaderboard", filters, anchor],
    enabled: !waitingForSubject,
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
    enabled: !!keyword && !waitingForSubject,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => readRewards<LeaderboardSearchResponse>(
      "/games/leaderboard/search", signal, { ...filters, q: keyword, after: pageParam },
    ),
    getNextPageParam: (last, _pages, _cursor, cursors) =>
      last.after && !cursors.includes(last.after) ? last.after : undefined,
  });
  const entries = rankingEntries(query.data?.pages);
  const matches = rankingEntries(search.data?.pages);
  const initialPages = anchor === undefined ? undefined : client.getQueryData<InfiniteData<LeaderboardResponse>>(
    ["rewards", "leaderboard", filters, undefined],
  )?.pages;
  const podium = podiumPlaces(rankingEntries(initialPages ?? query.data?.pages));
  const rank = query.data?.pages.find(page => page.my_rank)?.my_rank ?? initialPages?.find(page => page.my_rank)?.my_rank;
  const currentRow = useRef<HTMLTableRowElement>(null);
  const anchorRow = useRef<HTMLTableRowElement>(null);
  const visibleEntries = keyword ? matches : entries;
  const hasAnchor = !keyword && anchor !== undefined && entries.some(entry => entry.user_id === anchor);
  const isCurrent = (entry: LeaderboardEntryDto) => entry.is_current_user || entry.user_id === me?.user_id;
  const canJump = (rank?.rank ?? 0) > 0 && (visibleEntries.some(isCurrent) ||
    (!keyword && validId(me?.user_id) && anchor !== me.user_id));
  useEffect(() => {
    if (!hasAnchor) return;
    // The shell restores focus to main after a URL change. Focus the row after that frame.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        anchorRow.current?.focus({ preventScroll: true });
        anchorRow.current?.scrollIntoView({ block: "start" });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [anchor, hasAnchor]);

  function jumpToCurrent() {
    const row = currentRow.current;
    if (!row) {
      if (validId(me?.user_id)) updateScope(String(subjectId ?? ""), me.user_id);
      return;
    }
    row.focus({ preventScroll: true });
    row.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function updateScope(subject: string, userId?: number) {
    const next = new URLSearchParams(params);
    if (subject) next.set("subject", subject);
    else next.delete("subject");
    if (userId) next.set("anchor", String(userId));
    else next.delete("anchor");
    setParams(next);
  }
  return (
    <div className="classic-leaderboard">
      <div className="reward-toolbar classic-leaderboard-toolbar">
        <SearchForm
          compact searchInput
          label="Tìm thành viên trong bảng xếp hạng"
          placeholder="Tìm theo tên hoặc mã người dùng"
          value={draft}
          onChange={(value) => {
            setDraft(value);
            if (!value.trim()) setKeyword("");
            if (searchError && (!value.trim() || value.trim().length >= 2)) {
              setSearchError("");
            }
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (waitingForSubject) return;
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
            setChooseSubject(value === "subject");
            setDraft(""); setKeyword(""); setSearchError("");
            if (value === "semester") updateScope("");
          }}
          options={[{ value: "semester", label: "Toàn học kỳ" }, { value: "subject", label: "Theo môn học" }]} />
        {bySubject && <SelectMenu variant="compact" ariaLabel="Môn học xếp hạng" value={String(subjectId ?? "")}
          disabled={subjects.isPending}
          onChange={subject => { setChooseSubject(!subject); setDraft(""); setKeyword(""); setSearchError(""); updateScope(subject); }}
          options={[
            { value: "", label: "Chọn môn học" },
            ...(subjects.data ?? []).filter(item => validId(item.subject_id)).map(item => ({
              value: String(item.subject_id), label: item.name || `Môn học #${item.subject_id}`,
            })),
          ]} />}
      </div>
      {bySubject && subjects.isError && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
      <FieldFeedback id="leaderboard-search-error" message={searchError || undefined} />
      {waitingForSubject && <EmptyState title="Chọn môn học để xem xếp hạng" />}
      {!waitingForSubject && <>
        {query.isPending && !initialPages && <div className="leaderboard-loading" role="status" aria-label="Đang tải bảng xếp hạng">
          <div className="leaderboard-podium-placeholder" aria-hidden="true"><span /><span /><span /></div>
          <div className="leaderboard-rank-placeholder" aria-hidden="true" />
        </div>}
        {podium.some(Boolean) && (
          <section className="reward-podium" aria-labelledby="reward-podium-title">
            <h2 id="reward-podium-title"><span className="reward-icon" data-reward-tone="gold"><Trophy size={20} aria-hidden="true" /></span>
              {subjectId ? `Top 3 · ${subjects.data?.find(subject => subject.subject_id === subjectId)?.name || "Theo môn học"}` : "Top 3 học kỳ"}
            </h2>
            <LeaderboardPodium places={podium} />
          </section>
        )}
        {(rank || query.isSuccess) && (
          <section className="surface reward-my-rank" aria-label="Vị trí của bạn">
            <Avatar name={me?.full_name} url={me?.avatar_url} frame={me?.frame_url} />
            <div className="reward-my-identity"><strong>Vị trí của bạn</strong>{me?.full_name && <span>{me.full_name}</span>}</div>
            <div className="reward-my-score">
              <strong>{rank?.rank && rank.rank > 0 ? `#${rank.rank}` : "Chưa có thứ hạng"}</strong>
              {rank?.total_points != null && <span>{leaderboardPoints.format(rank.total_points)} điểm</span>}
            </div>
            {canJump && <button type="button" className="button button-secondary" onClick={jumpToCurrent}>
              Đến vị trí của tôi <ArrowDown size={15} aria-hidden="true" />
            </button>}
          </section>
        )}
        <section className="surface reward-rank-list" aria-labelledby="reward-ranking-title">
          <div className="reward-rank-title">
            <h2 id="reward-ranking-title"><span className="reward-icon" data-reward-tone="blue"><ListOrdered size={20} aria-hidden="true" /></span>Bảng xếp hạng</h2>
            {keyword && <button type="button" className="text-button" onClick={() => { setDraft(""); setKeyword(""); }}>Xóa tìm kiếm</button>}
            {anchor && !keyword && <button type="button" className="text-button" onClick={() => updateScope(String(subjectId ?? ""))}>Về đầu bảng xếp hạng</button>}
          </div>
          {keyword && <p className="reward-rank-query">Kết quả cho “{keyword}”</p>}
          {!keyword && query.hasPreviousPage && (
            <button className="button button-secondary reward-previous" disabled={query.isFetching}
              onClick={() => void query.fetchPreviousPage()}>Tải hạng trước</button>
          )}
          <RewardResults query={keyword ? search : query} empty={keyword ? "Không tìm thấy thành viên trong phạm vi này" : "Chưa có dữ liệu xếp hạng"}
            loadingLabel="Đang tải bảng xếp hạng" loading={<div className="leaderboard-table-placeholder" aria-hidden="true"><span /><span /><span /></div>}>
            {!!visibleEntries.length && <table className="reward-ranking-table" aria-labelledby="reward-ranking-title">
              <thead><tr><th scope="col">Hạng</th><th scope="col">Thành viên</th><th scope="col">Điểm</th></tr></thead>
              <tbody>{visibleEntries.map(entry => {
                const current = isCurrent(entry);
                const anchored = hasAnchor && entry.user_id === anchor;
                const medal = entry.rank != null && entry.rank >= 1 && entry.rank <= 3;
                return <tr key={entry.user_id} data-current-user={current || undefined}
                  ref={row => {
                    if (anchored) anchorRow.current = row;
                    if (current) currentRow.current = row;
                  }}
                  tabIndex={current || anchored ? -1 : undefined} aria-current={anchored ? "location" : undefined}>
                  <td><span className="lb-rank-badge" data-medal={medal ? entry.rank : undefined}>
                    {medal && (entry.rank === 1 ? <Trophy size={14} aria-hidden="true" /> : <Medal size={14} aria-hidden="true" />)}
                    {entry.rank != null && entry.rank > 0 ? `#${entry.rank}` : "—"}
                  </span></td>
                  <td><div className="reward-ranked-member">
                    <Link className="reward-ranked-user" to={`/users/${entry.user_id}`}>
                      <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
                      <span>{entry.full_name || entry.user_code || "Người dùng"}</span>
                    </Link>
                    {current && <span className="reward-you">Bạn</span>}
                    {keyword && <button type="button" className="text-button reward-locate"
                      aria-label={`Định vị ${entry.full_name || "người dùng"}`}
                      onClick={() => { updateScope(String(subjectId ?? ""), entry.user_id); setDraft(""); setKeyword(""); }}>
                      Định vị
                    </button>}
                  </div></td>
                  <td>{entry.total_points != null ? leaderboardPoints.format(entry.total_points) : "—"}</td>
                </tr>;
              })}</tbody>
            </table>}
          </RewardResults>
          {anchor && query.isSuccess && !hasAnchor && !keyword && (
            <p className="reward-rank-query" role="status">Thành viên này không có vị trí trong dữ liệu xếp hạng hiện tại.</p>
          )}
        </section>
      </>}
    </div>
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
      <div className="challenge-layout">
        <section className="surface rewards-panel game-panel-stack challenge-form-panel">
          <h3>Dự đoán theo lớp học phần</h3>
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
                          <BookOpen size={17} aria-hidden="true" /> {item.class_code || `Lớp #${item.course_class_id}`}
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
                  className="rewards-form challenge-entry-form"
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
                    Số sinh viên dự đoán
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
              ) : null}
            </>
          )}
          {prediction.isSuccess && <p role="status" className="notice notice-success">Đã gửi dự đoán.</p>}
          {prediction.isError && (
            <ErrorNotice message={errorMessage(prediction.error)} />
          )}
        </section>
        <aside className="surface rewards-panel challenge-facts" aria-label="Thời gian dự đoán">
          <h3>Mốc thời gian</h3>
          <div><Clock3 size={20} aria-hidden="true" /><p>Hạn gửi<strong>22:00 hôm nay</strong></p></div>
          <div><CalendarCheck size={20} aria-hidden="true" /><p>Chốt từ<strong>00:05 sau ngày dự đoán</strong></p></div>
          <small>Giờ Việt Nam</small>
        </aside>
      </div>
    </>
  );
}

const tabs = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "leaderboard", label: "Xếp hạng", icon: Trophy },
  { id: "challenges", label: "Thử thách", icon: Target },
  { id: "badges", label: "Huy hiệu", icon: Award },
  { id: "shop", label: "Cửa hàng", icon: ShoppingBag },
];
const legacyGames = new Set(challenges.map(item => item.id));

export function LegacyRewardsPage({ section }: { section: "badges" | "shop" }) {
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  const previous = next.get("tab");
  next.set("tab", section);
  if (section === "badges") next.set("view", previous === "mine" ? "mine" : "catalog");
  if (section === "shop" && previous === "inventory") next.set("view", "inventory");
  const { hash } = useLocation();
  return <Navigate replace to={`/rewards?${next}${hash}`} />;
}

export function RewardsPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const requested = params.get("tab");
  const oldGame = requested === "predictions" || requested === "games";
  const active = oldGame ? "challenges" : tabs.find(tab => tab.id === requested)?.id || "overview";
  const legacyGame = requested === "predictions" ? "participants" : requested === "games" ? "approved-questions" : undefined;
  const game = params.get("game") || legacyGame;
  const challenge = challenges.find(item => item.id === game);
  const history = params.get("view") === "history" || (requested === "predictions" && (params.has("before") || params.has("after")));
  if (requested === "error-reports") {
    const next = new URLSearchParams(params);
    next.set("tab", "error-reports");
    return <Navigate replace to={`/submissions?${next}${location.hash}`} />;
  }
  if (oldGame || requested === "check-in") {
    const next = new URLSearchParams(params);
    next.set("tab", active);
    if (history) next.set("view", "history");
    if (game && legacyGames.has(game)) next.set("game", game);
    return <Navigate replace to={`/rewards?${next}${location.hash}`} />;
  }

  return (
    <div className="academic-page learning-page learning-set-page rewards-workspace">
      <StickyHeader title="Thành tích">
        <TabBar tabs={tabs.map(({ id, label, icon: Icon }) => ({
          id, label, icon: <Icon size={17} aria-hidden="true" />, to: id === "overview" ? "/rewards" : `/rewards?tab=${id}`,
        }))} activeId={active} ariaLabel="Không gian thành tích" />
      </StickyHeader>
      <div className="learning-workspace-body">
        <div className="learning-workspace-main rewards-page">
          {active === "overview" && <RewardsOverview />}
          {active === "leaderboard" && <Leaderboard />}
          {active === "badges" && <BadgeCollection />}
          {active === "shop" && <CosmeticsCollection />}
          {active === "challenges" && (history ? (
            <>
              <ChallengeNavigation back />
              <ChallengeHistory />
            </>
          ) : challenge ? (
            <article className="challenge-detail" data-reward-tone={challenge.tone}>
              <ChallengeNavigation back />
              <header className="challenge-hero">
                <div className="challenge-hero-body">
                  <span className="challenge-art"><challenge.icon size={49} aria-hidden="true" /></span>
                  <div><h2>{challenge.label}</h2><p>{challenge.reward}</p></div>
                </div>
              </header>
              {challenge.id === "participants" ? <Predictions /> : <MoreGames key={challenge.id} game={challenge.id} />}
            </article>
          ) : (
            <>
              <ChallengeNavigation />
              <div className="game-hub-grid">
                {challenges.map(({ id, label, reward, icon: Icon, tone, action }) => (
                  <Link className="game-hub-card" key={id} data-reward-tone={tone} to={`/rewards?tab=challenges&game=${id}`}>
                    <span className="challenge-art"><Icon size={44} aria-hidden="true" /></span>
                    <span className="game-hub-copy"><strong>{label}</strong><small>{reward}</small></span>
                    <span className="game-hub-action">{action}<ArrowRight size={17} aria-hidden="true" /></span>
                  </Link>
                ))}
              </div>
            </>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChallengeNavigation({ back = false }: { back?: boolean }) {
  return (
    <div className={back ? "game-section-head challenge-back-toolbar" : "game-section-head"}>
      {back ? (
        <Link className="button button-secondary" to="/rewards?tab=challenges"><ArrowLeft size={17} aria-hidden="true" /> Tất cả thử thách</Link>
      ) : (
        <Link className="button button-secondary challenge-history-action" to="/rewards?tab=challenges&view=history"><History size={17} aria-hidden="true" /> Lịch sử</Link>
      )}
    </div>
  );
}
