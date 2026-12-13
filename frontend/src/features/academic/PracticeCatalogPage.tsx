import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowRight, Layers } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { SearchForm } from "../../components/SearchForm";
import { SelectMenu } from "../../components/ui/SelectMenu";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { nextCursor, routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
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
  const { state } = useLocation();
  const term = params.get("q") || "";
  const [draft, setDraft] = useState(term);
  useEffect(() => setDraft(term), [term]);
  const subject = routeId(params.get("subject") || undefined);
  const subjects = useSubjects();
  const subjectName = subjects.data?.find((item) => item.subject_id === subject)?.name;
  const catalogUrl = term ? `/practice-catalog?${new URLSearchParams({ q: term })}` : "/practice-catalog";
  const backTo = useBackTarget(catalogUrl, ["/question-bank"]);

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
    <AcademicPage
      title={subject ? subjectName || "Bộ luyện tập theo môn" : undefined}
      backTo={subject ? backTo : undefined}
    >
      <div className="x-bank-toolbar">
        <SearchForm
          label="Tìm bộ luyện tập"
          value={draft}
          onChange={setDraft}
          placeholder="Tiêu đề hoặc mã bộ câu hỏi…"
          onSubmit={(event) => {
            event.preventDefault();
            setParams(
              {
                ...(subject ? { subject: String(subject) } : {}),
                ...(draft.trim() ? { q: draft.trim() } : {}),
              },
              { state },
            );
          }}
        />
        <div className="x-bank-filter">
          <span>Môn học</span>
          <div>
            <SelectMenu
              variant="pill"
              ariaLabel="Môn học"
              value={subject ? String(subject) : ""}
              onChange={(val) => {
                setParams(
                  {
                    ...(val ? { subject: val } : {}),
                    ...(term ? { q: term } : {}),
                  },
                  { state: val ? state : undefined },
                );
              }}
              options={[
                { value: "", label: "Tất cả môn học" },
                ...(subject &&
                !subjects.data?.some((item) => item.subject_id === subject)
                  ? [{ value: String(subject), label: `Môn học #${subject}` }]
                  : []),
                ...(subjects.data
                  ?.filter((item) => validId(item.subject_id))
                  .map((item) => ({
                    value: String(item.subject_id),
                    label: item.name || `Môn học #${item.subject_id}`,
                  })) || []),
              ]}
            />
          </div>
        </div>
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
        <section className="x-bank-subjects">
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
            <EmptyState title="Chưa tìm thấy bộ luyện tập" />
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
                      state={{ backTo: params.size ? `/practice-catalog?${params}` : "/practice-catalog" }}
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
