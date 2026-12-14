import { ChevronRight, Video } from "lucide-react";
import { Link, useLocation } from "react-router";
import { Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { validId } from "../../lib/cursor";
import { useSubjects } from "./api";

export function LearningSubjects() {
  const query = useSubjects();
  const { pathname, search, state } = useLocation();
  const onCatalog = pathname.replace(/\/$/, "") === "/practice-catalog";
  const catalogParams = new URLSearchParams(onCatalog ? search : "");
  const currentSubject = catalogParams.get("subject");
  const subjects = query.data?.filter((subject) => validId(subject.subject_id)) ?? [];

  return (
    <section className="x-widget-card x-learning-subjects" aria-label="Luyện tập theo môn học">
      <h2 className="x-widget-title">Luyện tập theo môn học</h2>
      {query.isPending ? (
        <Loading label="Đang tải môn học…" />
      ) : query.isError ? (
        <QueryError error={query.error} retry={() => void query.refetch()} />
      ) : subjects.length ? (
        <ul className="x-learning-subject-list">
          {subjects.map(({ subject_id, name, code }) => {
            const params = new URLSearchParams(catalogParams);
            params.set("subject", String(subject_id));
            return (
              <li key={subject_id}>
                <Link
                  className="x-widget-row"
                  to={`/practice-catalog?${params}`}
                  state={onCatalog ? state : { backTo: pathname + search }}
                  aria-current={currentSubject === String(subject_id) ? "page" : undefined}
                  aria-label={code && name ? `${code} · ${name}` : name || code || "Môn học"}
                >
                  <div className="x-widget-meta">
                    <strong>{name || code || "Môn học"}</strong>
                    {name && code && <span>{code}</span>}
                  </div>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="x-learning-subject-empty">Chưa có môn học</p>
      )}
      <Link to="/videos" className="x-widget-row x-learning-videos">
        <Video size={17} aria-hidden="true" />
        Video bài giảng
      </Link>
    </section>
  );
}
