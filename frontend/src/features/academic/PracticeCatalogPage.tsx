import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { SearchForm } from "../../components/SearchForm";
import {
  EmptyState,
  QueryError,
} from "../../components/SocialFeedback";
import { nextCursor, routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import type { CursorPaginationDto } from "../social/types";
import { useProfile } from "../profile/api";
import { getAcademic, useSubjects } from "./api";
import { AcademicPage, SubjectSelect } from "./components";
import { LearningQuestionSetCard, LearningSetSkeletons } from "./LearningQuestionSetCard";
import { LearningPagination, learningPageSize, useLearningPage } from "./LearningPagination";
import { QuestionSetRow } from "./QuestionSetRow";

interface PracticeSet {
  session_id?: number;
  title?: string;
  content?: string;
  subject_name?: string;
  subject_code?: string;
  question_counts?: number;
  created_at?: string;
  react_count?: number;
  comment_count?: number;
}

export function PracticeCatalogPage() {
  const student = useProfile().data?.role === "STUDENT";
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const term = (params.get("q") || "").trim().slice(0, 120);
  const [draft, setDraft] = useState(term);
  useEffect(() => setDraft(term), [term]);
  const subject = routeId(params.get("subject") || undefined);
  const subjects = useSubjects();
  const subjectName = subjects.data?.find((item) => item.subject_id === subject)?.name;
  const catalogUrl = term ? `/practice-catalog?${new URLSearchParams({ q: term })}` : "/practice-catalog";
  const backTo = useBackTarget(catalogUrl, ["/question-bank", "/submissions", "/search"]);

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
          limit: learningPageSize,
        },
        signal,
      ),
    getNextPageParam: (page, _pages, cursor) => nextCursor(page, cursor),
  });

  const paging = useLearningPage(practice.data?.pages);
  const sets = paging.page?.contents ?? [];
  const seen = new Set<number>();
  const visibleSets = student ? sets.filter(item => {
    if (!validId(item.session_id)) return true;
    if (seen.has(item.session_id)) return false;
    seen.add(item.session_id);
    return true;
  }) : sets;
  const returnToCatalog = params.size ? `/practice-catalog?${params}` : "/practice-catalog";

  return (
    <AcademicPage
      title={subject ? subjectName || "Bộ luyện tập theo môn" : undefined}
      backTo={subject ? backTo : undefined}
      tabsOnly={!subject}
      className={student ? "learning-set-page" : undefined}
    >
      <div ref={paging.top} className="learning-page-anchor" />
      <div className={`x-academic-toolbar${student ? " learning-practice-toolbar" : ""}`}>
        <SearchForm
          compact
          searchInput={student}
          label="Tìm bộ luyện tập"
          maxLength={120}
          value={draft}
          onChange={setDraft}
          placeholder="Tìm theo tên bộ câu hỏi"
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
        <SubjectSelect
          compact
          selectVariant={student ? "compact" : undefined}
          subjects={subjects.data?.filter((item) => validId(item.subject_id))}
          value={subject ? String(subject) : ""}
          onChange={(value) => {
            setParams(
              {
                ...(value ? { subject: value } : {}),
                ...(term ? { q: term } : {}),
              },
              { state: value ? state : undefined },
            );
          }}
        />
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
            <div className="x-academic-filter-group x-academic-topics">
              {topics.data
                .filter((topic) => topic.active !== false && topic.name)
                .map((topic) => (
                  <span key={topic.id} className="x-academic-filter-pill">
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
        <LearningSetSkeletons label="Đang tải bộ luyện tập…" list={!student} />
      ) : (
        <>
          {!sets.length && !practice.isError && (
            <div className="learning-empty-results">
              <EmptyState title="Chưa tìm thấy bộ luyện tập" />
              {student && term && <Link
                className="button button-secondary"
                to={`/question-bank?${new URLSearchParams({ type: "SESSION", query: term })}`}
                state={{ catalogReturn: returnToCatalog }}
              >Tìm bộ câu hỏi trên SNSQB</Link>}
            </div>
          )}
          <div className={student ? "learning-set-grid" : "x-post-list"}>
            {visibleSets.map((item, index) => student ? (
              <LearningQuestionSetCard key={item.session_id ?? `set-${index}`} ready backTo={returnToCatalog} set={{
                id: item.session_id,
                title: item.title,
                description: item.content,
                subjectCode: item.subject_code,
                subjectName: item.subject_name,
                questionCount: item.question_counts,
                createdAt: item.created_at,
                reactions: item.react_count,
                comments: item.comment_count,
              }} />
            ) : (
              <QuestionSetRow
                key={item.session_id}
                title={item.title || "Bộ câu hỏi luyện tập"}
                description={item.content}
                subject={item.subject_name}
                questionCount={item.question_counts}
                action={validId(item.session_id) ? {
                  to: `/practice/${item.session_id}`,
                  backTo: returnToCatalog,
                  label: "Mở bộ & luyện tập",
                } : undefined}
              />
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
          <LearningPagination {...paging} hasNext={!!practice.hasNextPage} busy={practice.isFetching}
            load={() => practice.fetchNextPage()} />
        </>
      )}
    </AcademicPage>
  );
}
