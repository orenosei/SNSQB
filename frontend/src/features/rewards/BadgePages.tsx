import { useState } from "react";
import { isAxiosError } from "axios";
import { Award } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { imageUrl } from "../../components/Avatar";
import { Loading } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { readRewards } from "./api";
import { TabBar } from "../../components/ui/TabBar";
import { SelectMenu } from "../../components/ui/SelectMenu";
import type { BadgeResponseDto, UserBadgeResponseDto } from "../../lib/contracts/v2";

type Badge = BadgeResponseDto & UserBadgeResponseDto;

type BadgeCriteriaDetails = NonNullable<BadgeResponseDto["criteria"]> & {
  threshold?: number;
  streak_days?: number;
  approved_questions_count?: number;
  subject_code?: string;
  target_rank?: number;
  period?: "SUBJECT" | "SEMESTER";
};

const events: Record<NonNullable<BadgeResponseDto["badge_trigger_event"]>, string> = {
  APPROVED_QUESTIONS: "Câu hỏi được duyệt",
  PROPOSED_QUESTIONS: "Câu hỏi đề xuất",
  REVIEWED_SESSIONS: "Phiên đã duyệt",
  ACCEPTED_FRIENDS: "Kết bạn thành công",
  PUBLIC_POINTS: "Điểm công khai",
  STUDY_STREAK: "Chuỗi học tập",
  LEADERBOARD_RANK: "Thứ hạng",
  MANUAL_GRANT: "Trao theo quyết định",
};

function criterionLabel(badge: Badge) {
  const criterion: BadgeCriteriaDetails | undefined = badge.criteria;
  switch (criterion?.type) {
    case "COUNTER_THRESHOLD":
      return validId(criterion.threshold) ? `Ngưỡng cần đạt: ${criterion.threshold}` : undefined;
    case "STREAK":
      return validId(criterion.streak_days) ? `${criterion.streak_days} ngày liên tiếp` : undefined;
    case "SUBJECT_MASTERY":
      return validId(criterion.approved_questions_count)
        ? `${criterion.approved_questions_count} câu hỏi được duyệt${criterion.subject_code ? ` · ${criterion.subject_code}` : ""}` : undefined;
    case "LEADERBOARD_RANK":
      return validId(criterion.target_rank)
        ? `Top ${criterion.target_rank}${criterion.period === "SEMESTER" ? " học kỳ" : criterion.period === "SUBJECT" ? " theo môn" : ""}` : undefined;
    case "MANUAL_GRANT":
      return "Trao theo quyết định";
  }
}

function useBadgeCollection(path: string, enabled = true) {
  return useQuery({
    queryKey: ["rewards", path],
    queryFn: ({ signal }) => readRewards<Badge[]>(path, signal),
    enabled,
    staleTime: path === "/badges" ? undefined : 0,
    refetchOnMount: path === "/badges" ? true : "always",
  });
}

const tiers: Record<string, string> = {
  BRONZE: "Đồng",
  SILVER: "Bạc",
  GOLD: "Vàng",
  PLATINUM: "Bạch kim",
};

function BadgeCard({
  badge,
  detail = false,
  earned,
}: {
  badge: Badge;
  detail?: boolean;
  earned?: boolean;
}) {
  const icon = imageUrl(badge.icon_url);
  const criterion = criterionLabel(badge);
  return (
    <article className="surface rewards-panel badge-card" data-tier={badge.badge_tier} data-earned={earned}>
      <span className="reward-badge-icon">
        {icon ? <img src={icon} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <Award aria-hidden="true" />}
      </span>
      <div>
        <h2>
          {detail || !validId(badge.badge_id) ? (
            badge.name || "Huy hiệu"
          ) : (
            <Link to={`/badges/${badge.badge_id}`}>
              {badge.name || "Huy hiệu"}
            </Link>
          )}
        </h2>
        {badge.badge_tier && (
          <p className="reward-badge-tier">{tiers[badge.badge_tier] || badge.badge_tier}</p>
        )}
        {badge.description && <p>{badge.description}</p>}
        {earned != null && <span className={`academic-badge ${earned ? "status-approved" : "status-unknown"}`}>{earned ? "Đã đạt" : "Chưa đạt"}</span>}
        {criterion && <p>{criterion}</p>}
        {detail && badge.badge_trigger_event && badge.badge_trigger_event !== "MANUAL_GRANT" && (
          <p className="muted">{events[badge.badge_trigger_event]}</p>
        )}
        {badge.earned_at && <p>Nhận ngày {formatTime(badge.earned_at)}</p>}
        {detail && badge.total_earned_users != null && (
          <p>{badge.total_earned_users} người đã nhận</p>
        )}
        {badge.active === false && <p className="muted">Đã ngừng trao</p>}
      </div>
    </article>
  );
}

function BadgeList({ path, tier, onTier }: { path: string; tier?: string; onTier?: (tier: string) => void }) {
  const catalog = path === "/badges";
  const query = useBadgeCollection(path);
  const own = useBadgeCollection("/badges/me", catalog);
  const earned = catalog && own.isSuccess
    ? new Set(own.data?.map((badge) => badge.badge_id)) : undefined;
  if (query.isPending || (!catalog && query.isFetching && !query.isError))
    return <Loading label="Đang tải huy hiệu…" />;
  if (query.isError)
    return (
      <QueryError error={query.error} retry={() => void query.refetch()} />
    );
  const badges = (query.data ?? []).filter(badge => !tier || badge.badge_tier === tier);
  return (
    <>
      {catalog && own.isError && <QueryError error={own.error} retry={() => void own.refetch()} />}
      {onTier && !!query.data?.length && (
        <div className="reward-toolbar">
          <SelectMenu variant="compact" ariaLabel="Cấp huy hiệu" value={tier || ""} onChange={onTier}
            options={[{ value: "", label: "Mọi cấp huy hiệu" }, ...Object.entries(tiers).map(([value, label]) => ({ value, label }))]} />
        </div>
      )}
      {badges.length ? (
        <div className="rewards-grid reward-badge-grid">
          {badges.map(badge => (
            <BadgeCard key={badge.badge_id} badge={badge} earned={catalog ? earned?.has(badge.badge_id) : true} />
          ))}
        </div>
      ) : <EmptyState title={tier ? "Chưa có huy hiệu ở cấp này" : "Chưa có huy hiệu"} />}
    </>
  );
}

export function BadgeCollection() {
  const [params] = useSearchParams();
  const active = params.get("view") === "catalog" ? "catalog" : "mine";
  const [tier, setTier] = useState("");
  return (
    <>
      <TabBar variant="segmented" activeId={active} ariaLabel="Bộ sưu tập huy hiệu" tabs={[
        { id: "mine", label: "Của tôi", to: "/rewards?tab=badges" },
        { id: "catalog", label: "Danh mục", to: "/rewards?tab=badges&view=catalog" },
      ]} />
      <BadgeList path={active === "mine" ? "/badges/me" : "/badges"} tier={tier} onTier={setTier} />
    </>
  );
}

export function BadgeDetailPage() {
  const id = routeId(useParams().badgeId);
  const path = `/badges/${id}`;
  const query = useQuery({
    queryKey: ["rewards", path],
    enabled: id !== undefined,
    refetchOnMount: "always",
    queryFn: ({ signal }) => readRewards<Badge>(path, signal),
  });
  return (
    <div className="x-feed-page">
      <StickyHeader title="Chi tiết huy hiệu" backTo="/rewards?tab=badges&view=catalog" />
      <div className="x-rewards-body rewards-page">
        {!id ? (
          <p>Đường dẫn huy hiệu không hợp lệ.</p>
        ) : query.isPending ? (
          <Loading label="Đang tải huy hiệu…" />
        ) : isAxiosError(query.error) && query.error.response?.status === 404 ? (
          <EmptyState title="Huy hiệu không còn khả dụng" />
        ) : query.isError ? (
          <QueryError error={query.error} retry={() => void query.refetch()} />
        ) : (
          query.data && <BadgeCard badge={query.data} detail />
        )}
      </div>
    </div>
  );
}

export function UserBadgesPage() {
  const id = routeId(useParams().userId);
  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Huy hiệu của người dùng"
        backTo={id ? `/users/${id}` : "/friends"}
      />
      <div className="x-rewards-body rewards-page">
        {id ? (
          <BadgeList path={`/badges/users/${id}`} />
        ) : (
          <p>Đường dẫn hồ sơ không hợp lệ.</p>
        )}
      </div>
    </div>
  );
}
