import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight, Trophy } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import { Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import type { LeaderboardResponse } from "../../lib/contracts/v2";
import { validId } from "../../lib/cursor";
import { useEnrolledCourseClasses } from "../academic/api";
import { LeaderboardPodium, leaderboardPoints, podiumPlaces } from "../rewards/LeaderboardPodium";
import { readRewards } from "../rewards/api";

const leaderboardPath = "/rewards?tab=leaderboard";

function EnrolledSubjects() {
  const query = useEnrolledCourseClasses();
  const subjects = new Map<number, { name?: string; code?: string }>();
  for (const course of query.data ?? []) {
    if (!validId(course.subject_id)) continue;
    const previous = subjects.get(course.subject_id);
    subjects.set(course.subject_id, {
      name: previous?.name || course.subject_name,
      code: previous?.code || course.subject_code,
    });
  }
  return (
    <section className="home-rail-panel" aria-labelledby="home-subjects-title">
      <h2 id="home-subjects-title">Môn học của bạn</h2>
      {query.isPending ? <Loading label="Đang tải môn học…" />
        : query.isError ? <QueryError error={query.error} retry={() => void query.refetch()} />
        : subjects.size ? <ul className="home-rail-list home-subject-list">
            {[...subjects].map(([id, subject]) => (
              <li key={id}>
                <Link to={`/practice-catalog?subject=${id}`} className="home-subject-link">
                  <span className="home-subject-icon"><BookOpen size={17} aria-hidden="true" /></span>
                  <span className="home-rail-copy">
                    <strong>{subject.name || subject.code || "Môn học"}</strong>
                    {subject.code && subject.name && <small>{subject.code}</small>}
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        : <Link className="home-rail-link" to="/practice-catalog">Khám phá kho luyện tập <ChevronRight size={16} aria-hidden="true" /></Link>}
    </section>
  );
}

function SemesterHonors() {
  const query = useQuery({
    queryKey: ["rewards", "leaderboard-summary", 3],
    queryFn: ({ signal }) => readRewards<LeaderboardResponse>("/games/leaderboard", signal, { period: "SEMESTER", limit: 3 }),
  });
  const places = podiumPlaces(query.data?.entries ?? []);
  const leaders = [places[1], places[0], places[2]].filter(entry => entry !== undefined);
  const myRank = query.data?.my_rank;

  return (
    <section className="home-rail-panel home-honors" aria-labelledby="home-honors-title">
      <h2 id="home-honors-title"><Trophy size={18} aria-hidden="true" /> Bảng vàng học kỳ</h2>
      {query.isPending ? <Loading label="Đang tải bảng xếp hạng…" />
        : query.isError ? <QueryError error={query.error} retry={() => void query.refetch()} />
        : leaders.length > 0 && <>
          <LeaderboardPodium places={places} compact />
          <ol className="home-rail-list home-podium-fallback">
            {leaders.map((entry, index) => (
              <li className="home-rank-row" key={entry.user_id ?? index}>
                <span className="home-rank" data-rank={entry.rank} aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
                <Avatar name={entry.full_name} url={entry.avatar_url} frame={entry.frame_url} />
                <span className="home-rail-copy">
                  {validId(entry.user_id)
                    ? <Link to={`/users/${entry.user_id}`}>{entry.full_name || entry.user_code || "Sinh viên"}</Link>
                    : entry.full_name || entry.user_code || "Sinh viên"}
                </span>
                {entry.total_points != null && <span className="home-points">{leaderboardPoints.format(entry.total_points)} điểm</span>}
              </li>
            ))}
          </ol>
        </>}
      {!query.isError && myRank && (validId(myRank.rank) || myRank.total_points != null) && (
        <div className="home-own-ranking">
          <strong>Thành tích của bạn</strong>
          <dl>
            {validId(myRank.rank) && <div><dt>Vị trí</dt><dd>#{leaderboardPoints.format(myRank.rank)}</dd></div>}
            {myRank.total_points != null && <div><dt>Điểm tích lũy</dt><dd>{leaderboardPoints.format(myRank.total_points)}</dd></div>}
          </dl>
        </div>
      )}
      <Link className="home-rail-link" to={leaderboardPath}>
        Xem bảng xếp hạng <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

export function StudentFeedRail() {
  return <><EnrolledSubjects /><SemesterHonors /></>;
}
