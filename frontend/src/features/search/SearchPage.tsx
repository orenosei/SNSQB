import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { SearchForm } from "../../components/SearchForm";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage } from "../../lib/api";
import { UserCard } from "../people/UserCard";
import { PostCard } from "../posts/PostCard";
import {
  deleteSavedSearch,
  getSavedSearches,
  saveSearch,
  searchTypes,
  useSearch,
} from "./api";

const AcademicSearchResult = lazy(() =>
  import("./AcademicSearchResult").then((module) => ({
    default: module.AcademicSearchResult,
  })),
);

const typeLabels = {
  ALL: "Tất cả",
  USER: "Người dùng",
  POST: "Bài viết",
  QUESTION: "Câu hỏi",
  SESSION: "Bộ câu hỏi",
  SUBJECT: "Môn học",
};

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const term = params.get("query") || "";
  const type =
    searchTypes.find((value) => value === params.get("type")) || "USER";
  const [draft, setDraft] = useState(term);

  useEffect(() => {
    setDraft(term);
  }, [term]);

  const query = useSearch(term, type);
  const saved = useQuery({
    queryKey: ["saved-searches"],
    queryFn: getSavedSearches,
  });
  const client = useQueryClient();
  const recordSearch = useMutation({
    mutationFn: saveSearch,
    onSuccess: () =>
      void client.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
  const removeSaved = useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () =>
      void client.invalidateQueries({ queryKey: ["saved-searches"] }),
  });

  const items = query.data?.pages.flatMap((page) => page.items || []) || [];

  function submit(event: FormEvent) {
    event.preventDefault();
    const keyword = draft.trim();
    if (!keyword) return;
    setParams({ query: keyword, type });
    recordSearch.mutate(keyword);
  }

  const tabs = searchTypes.map((value) => ({
    id: value,
    label: typeLabels[value],
  }));

  return (
    <div className="x-feed-page">
      <StickyHeader title="Khám phá &amp; Tìm kiếm">
        <div className="x-search-header-box">
          <SearchForm
            label="Từ khóa tìm kiếm"
            value={draft}
            onChange={setDraft}
            onSubmit={submit}
            placeholder="Nhập tên, chủ đề hoặc nội dung…"
            required
          />
        </div>
        <TabBar
          tabs={tabs}
          activeId={type}
          onChange={(nextType) =>
            setParams({ ...(term ? { query: term } : {}), type: nextType })
          }
          ariaLabel="Loại kết quả tìm kiếm"
        />
      </StickyHeader>

      {recordSearch.isError && (
        <p role="status" className="x-filter-hint">
          Chưa lưu được lượt tìm kiếm này.
        </p>
      )}

      {!!saved.data?.saved_searches?.length && (
        <section className="x-search-section">
          <h2>Tìm kiếm gần đây</h2>
          <div className="x-chip-wrap">
            {saved.data.saved_searches.map((item) => (
              <span key={item.saved_search_id} className="x-chip">
                <button
                  type="button"
                  onClick={() =>
                    item.query_text &&
                    setParams({ query: item.query_text, type })
                  }
                >
                  {item.query_text}
                </button>
                <button
                  type="button"
                  aria-label={`Xóa ${item.query_text} khỏi lịch sử`}
                  disabled={removeSaved.isPending}
                  onClick={() =>
                    item.saved_search_id &&
                    removeSaved.mutate(item.saved_search_id)
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      {!!saved.data?.trending_searches?.length && (
        <section className="x-search-section">
          <h2>Đang được tìm kiếm</h2>
          <div className="x-chip-wrap">
            {saved.data.trending_searches.map((item) => (
              <button
                type="button"
                key={item}
                className="x-chip"
                onClick={() => setParams({ query: item, type })}
              >
                {item}
              </button>
            ))}
          </div>
        </section>
      )}

      {removeSaved.isError && (
        <ErrorNotice message={errorMessage(removeSaved.error)} />
      )}
      {saved.isError && (
        <QueryError error={saved.error} retry={() => void saved.refetch()} />
      )}

      {!term.trim() ? (
        <EmptyState
          title="Một kết nối mới bắt đầu từ tìm kiếm"
          description="Nhập từ khóa để tìm người dùng, bài viết hoặc bộ câu hỏi trong cộng đồng SNSQB."
        />
      ) : query.isPending ? (
        <Loading label="Đang tìm kiếm…" />
      ) : (
        <>
          <p className="x-search-summary">
            Kết quả cho “{term}”
            {query.data?.pages[0]?.total_hits !== undefined
              ? ` · ${query.data.pages[0].total_hits} kết quả`
              : ""}
          </p>
          {!items.length && !query.isError && (
            <EmptyState
              title="Chưa tìm thấy kết quả"
              description="Thử một từ khóa khác hoặc chuyển loại kết quả tìm kiếm."
            />
          )}
          <div className={type === "USER" ? "people-grid" : "x-post-list"}>
            {items.map((item, index) =>
              item.type === "USER" && item.user ? (
                <UserCard
                  key={`USER-${item.user.user_id || index}`}
                  person={item.user}
                  subtitle={item.user.school_faculty || item.user.bio}
                />
              ) : item.type === "POST" && item.post ? (
                <PostCard
                  key={`POST-${item.post.post_id || index}`}
                  post={{
                    post_id: item.post.post_id,
                    content: item.post.content,
                    created_at: item.post.created_at,
                    react_count: item.post.react_count,
                    comment_count: item.post.comment_count,
                    author: {
                      full_name: item.post.author_name,
                      avatar_url: item.post.author_avatar_url,
                    },
                  }}
                />
              ) : (
                <Suspense
                  key={`${item.type}-${item.question?.question_id || item.session?.session_id || item.subject?.subject_id || index}`}
                  fallback={<Loading label="Đang mở kết quả học tập…" />}
                >
                  <AcademicSearchResult item={item} />
                </Suspense>
              ),
            )}
          </div>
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
      )}
    </div>
  );
}
