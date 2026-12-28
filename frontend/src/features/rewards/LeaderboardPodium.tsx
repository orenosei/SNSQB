import { Crown } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import type { LeaderboardEntryDto } from "../../lib/contracts/v2";
import { validId } from "../../lib/cursor";

export const leaderboardPoints = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export function podiumPlaces(entries: LeaderboardEntryDto[]) {
  return [2, 1, 3].map(rank => entries.find(entry => entry.rank === rank));
}

export function LeaderboardPodium({ places, compact = false }: {
  places: ReturnType<typeof podiumPlaces>;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "reward-podium-grid home-mini-podium" : "reward-podium-grid"}>
      {places.map((entry, index) => {
        if (!entry) return <div key={index} aria-hidden="true" />;
        const name = entry.full_name || (compact ? entry.user_code || "Sinh viên" : "Người dùng");
        const content = <>
          <span className="sr-only">Hạng {entry.rank} </span>
          {entry.rank === 1 && <Crown className="reward-podium-crown" size={compact ? 17 : 29} aria-hidden="true" />}
          <span className="reward-podium-avatar"><Avatar name={name} url={entry.avatar_url} frame={entry.frame_url} /></span>
          <strong className="reward-podium-name" title={compact ? name : undefined}>{name}</strong>
          {(entry.total_points != null || compact) && <span className="reward-podium-points">
            {entry.total_points != null && <><strong>{compact ? leaderboardPoints.format(entry.total_points) : entry.total_points}</strong> điểm</>}
          </span>}
          <span className="reward-podium-base" aria-hidden="true">{entry.rank}</span>
        </>;
        const props = { className: "reward-podium-place", "data-place": entry.rank };
        return compact && !validId(entry.user_id)
          ? <div key={index} {...props}>{content}</div>
          : <Link key={index} {...props} to={`/users/${entry.user_id}`}>{content}</Link>;
      })}
    </div>
  );
}
