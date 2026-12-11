import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowRight, Layers } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { SearchForm } from "../../components/SearchForm";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { nextCursor, routeId, validId } from "../../lib/cursor";
import type { CursorPaginationDto } from "../social/types";
import { getAcademic, useSubjects } from "./api";
import { AcademicPage } from "./components";

interface PracticeSet {
  session_id: number;
  session_code?: string;
  title?: string;
  content?: string;
  subject_name?: string;
  question_counts?: number;
}

export function PracticeCatalogPage() {
  const [params, setParams] = useSearchParams();
  const term = params.get("q") || "";
  const [draft, setDraft] = useState(term);
  useEffect(() => setDraft(term), [term]);
  const subject = routeId(params.get("subject") || undefined);
  const subjects = useSubjects();

  const topics = useQuery({
    queryKey: ["academic", "topics", subject],
    enabled: subject !== undefined,
    queryFn: ({ signal }) =>
      getAcademic<{ id: number; name?: string; active?: boolean }[]>(
        `/subjects/${subject}/topics`,
        undefined,
        signal,
      ),
  });

  const practice = useInfiniteQuery({
    queryKey: ["academic", "practice-catalog", subject, term],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      getAcademic<{
        contents?: PracticeSet[];
        pagination?: CursorPaginationDto;
      }>(
        "/sessions/practice-catalog",
        {
          subject_id: subject,
          q: term.trim() || undefined,
          after: pageParam,
          limit: 20,
        },
        signal,
      ),
    getNextPageParam: (page, _pages, cursor) => nextCursor(page, cursor),
  });

  const sets =
    practice.data?.pages.flatMap((page) => page.contents || []) || [];

  return (
    <AcademicPage>
      <div className="x-bank-toolbar" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <SearchForm
          label="Tìm bộ luyện tập"
          value={draft}
          onChange={setDraft}
          placeholder="Tiêu đề hoặc mã bộ câu hỏi…"
          onSubmit={(event) => {
            event.preventDefault();
            setParams({
              ...(subject ? { subject: String(subject) } : {}),
              ...(draft.trim() ? { q: draft.trim() } : {}),
            });
          }}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 600 }}>
          <span style={{ color: "var(--x-text-muted)", whiteSpace: "nowrap" }}>Môn học:</span>
          <select
            value={subject || ""}
            style={{
              flex: 1,
              height: 36,
              padding: "0 12px",
              borderRadius: "var(--x-radius-pill)",
              border: "1px solid var(--x-border-strong)",
              background: "var(--x-bg)",
              color: "var(--x-text)",
              fontSize: 14,
            }}
            onChange={(event) => {
              setParams({
                ...(event.target.value ? { subject: event.target.value } : {}),
                ...(term ? { q: term } : {}),
              });
            }}
          >
            <option value="">Tất cả môn học</option>
            {subject &&
              !subjects.data?.some((item) => item.subject_id === subject) && (
                <option value={subject}>Môn học #{subject}</option>
              )}
            {subjects.data
              ?.filter((item) => validId(item.subject_id))
              .map((item) => (
                <option key={item.subject_id} value={item.subject_id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
      </div>

      {subjects.isError && (
        <div style={{ padding: "8px 16px" }}>
          <QueryError
            error={subjects.error}
            retry={() => void subjects.refetch()}
          />
        </div>
      )}

      {subject && (
        <section className="x-bank-subjects" style={{ borderBottom: "1px solid var(--x-border)" }}>
          <div className="x-bank-subjects-head">
            <h2>Chủ đề của môn học</h2>
          </div>
          {topics.isPending ? (
            <Loading label="Đang tải chủ đề…" />
          ) : topics.isError ? (
            <QueryError
              error={topics.error}
              retry={() => void topics.refetch()}
            />
          ) : topics.data?.some(
              (topic) => topic.active !== false && topic.name,
            ) ? (
            <div className="x-chip-wrap">
              {topics.data
                .filter((topic) => topic.active !== false && topic.name)
                .map((topic) => (
                  <span key={topic.id} className="x-subject-pill">
                    {topic.name}
                  </span>
                ))}
            </div>
          ) : (
            <p className="x-post-meta">Chưa có chủ đề đang hoạt động.</p>
          )}
        </section>
      )}

      {practice.isPending ? (
        <Loading label="Đang tải bộ luyện tập…" />
      ) : (
        <>
          {!sets.length && !practice.isError && (
            <EmptyState
              title="Chưa tìm thấy bộ luyện tập"
              description="Thử đổi môn học hoặc từ khóa."
            />
          )}
          <div className="x-post-list">
            {sets.map((item) => (
              <article className="x-bank-row" key={item.session_id}>
                <span className="x-bank-row-icon" aria-hidden="true">
                  <Layers size={19} />
                </span>
                <div className="x-bank-row-body">
                  <div className="x-bank-tags">
                    {item.subject_name && (
                      <span className="x-subject-pill">{item.subject_name}</span>
                    )}
                    {item.session_code && (
                      <span className="x-post-meta">{item.session_code}</span>
                    )}
                    <span className="x-post-meta">
                      · {item.question_counts ?? "—"} câu hỏi
                    </span>
                  </div>
                  <h2 className="x-bank-row-title">
                    {item.title || "Bộ câu hỏi luyện tập"}
                  </h2>
                  {item.content && (
                    <p className="x-bank-row-desc">{item.content}</p>
                  )}
                  {validId(item.session_id) && (
                    <Link
                      className="x-activity-link"
                      to={`/practice/${item.session_id}`}
                    >
                      Mở bộ &amp; luyện tập{" "}
                      <ArrowRight
                        size={15}
                        style={{ display: "inline", verticalAlign: "text-bottom" }}
                      />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
          {practice.isError && (
            <QueryError
              error={practice.error}
              retry={() =>
                void (practice.isFetchNextPageError
                  ? practice.fetchNextPage()
                  : practice.refetch())
              }
            />
          )}
          <LoadMore
            hasNext={!!practice.hasNextPage}
            pending={practice.isFetchingNextPage}
            load={() => void practice.fetchNextPage()}
          />
        </>
      )}
    </AcademicPage>
  );
}
