import { isAxiosError } from "axios";
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Clock, FileQuestion, FileText, Layers, Search, TrendingUp, Users, X } from "lucide-react";
import { useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { FieldFeedback } from "../../components/FieldFeedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage, isAccessDenied } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { UserCard } from "../people/UserCard";
import { usePost } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import type { PostSearchResultDto, UserSearchResultDto } from "../social/types";
import { deleteSavedSearch, getSavedSearches, saveSearch, searchTypes, searchItems, searchResultId, useSearch } from "./api";
import { visibleTrendingSearches } from "./trending";
import "../../styles/explore.css";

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
const typeIcons = { ALL: Search, USER: Users, POST: FileText, QUESTION: FileQuestion, SESSION: Layers, SUBJECT: BookOpen };
const roleLabels = { STUDENT: "Sinh viên", LECTURER: "Giảng viên", ADMIN: "Quản trị viên" };
const tabs = searchTypes.map(id => {
  const Icon = typeIcons[id];
  return { id, label: typeLabels[id], icon: <Icon size={16} aria-hidden="true" /> };
});
const resultNumber = new Intl.NumberFormat("vi-VN");

function SearchPerson({ user, backTo }: { user: UserSearchResultDto; backTo: string }) {
  const identity = [user.student_lecturer_code, user.role && roleLabels[user.role]].filter(Boolean).join(" · ");
  return <UserCard person={user} backTo={backTo} subtitle={identity || user.school_faculty || user.bio} />;
}

function SearchPost({ result }: { result: PostSearchResultDto }) {
  const post = usePost(result.post_id);
  if (isAccessDenied(post.error) || (isAxiosError(post.error) && post.error.response?.status === 404)) {
    return <p className="explore-post-unavailable">Bài viết này không còn khả dụng.</p>;
  }
  return <PostCard homeFeed post={post.data ?? {
    post_id: result.post_id,
    post_type: result.post_type,
    content: result.content,
    created_at: result.created_at,
    react_count: result.react_count,
    comment_count: result.comment_count,
    media_urls: result.media_urls?.map(url => ({ url })),
    author: {
      user_id: result.author_id,
      full_name: result.author_name,
      avatar_url: result.author_avatar_url,
      frame_url: result.author_frame_url,
    },
  }} />;
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const term = params.get("query") || "";
  const type = searchTypes.find(value => value === params.get("type")) || "ALL";
  const [draft, setDraft] = useState(term);
  const [validation, setValidation] = useState("");
  const [savedTarget, setSavedTarget] = useState<{ id: number; keyword: string }>();
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(term);
    setValidation(term.trim().length === 1 ? "Vui lòng nhập từ 2 ký tự trở lên." : "");
  }, [term]);

  const trimmedTerm = term.trim();
  const query = useSearch(term, type);
  const saved = useQuery({ queryKey: ["saved-searches"], queryFn: getSavedSearches, enabled: !trimmedTerm });
  const client = useQueryClient();
  const recordSearch = useMutation({
    mutationFn: saveSearch,
    onSuccess: () => void client.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
  const removeSaved = useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () => {
      setSavedTarget(undefined);
      void client.invalidateQueries({ queryKey: ["saved-searches"] });
    },
  });

  const recent = saved.data?.saved_searches?.filter(item => item.query_text?.trim()) ?? [];
  const trending = visibleTrendingSearches(saved.data?.trending_searches);
  const items = searchItems(query.data?.pages);
  const groups = (type === "ALL" ? searchTypes.filter(kind => kind !== "ALL") : [type])
    .map(kind => ({ kind, items: items.filter(item => item.type === kind) }))
    .filter(group => group.items.length);
  const total = query.data?.pages[0]?.total_hits;
  const backTo = params.size ? `/search?${params}` : "/search";

  function changeSearch(values: Record<string, string>) {
    setParams(values, { state: { preserveMainFocus: true } });
  }

  function clearTerm() {
    setDraft("");
    setValidation("");
    recordSearch.reset();
    changeSearch({ type });
    searchInput.current?.focus();
  }

  function runSearch(value: string, record = false) {
    const keyword = value.trim();
    recordSearch.reset();
    if (!keyword) {
      clearTerm();
      return;
    }
    if (keyword.length < 2) {
      setValidation("Vui lòng nhập từ 2 ký tự trở lên.");
      return;
    }
    setDraft(keyword);
    setValidation("");
    changeSearch({ query: keyword, type });
    if (record) recordSearch.mutate(keyword);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    runSearch(draft, true);
  }

  return (
    <div className="x-feed-page explore-page">
      <StickyHeader title="Khám phá">
        <div className="explore-search-header">
          <form className="x-search-pill explore-search" role="search" aria-label="Tìm kiếm trên SNSQB" onSubmit={submit}>
            <button type="submit" className="x-icon-btn explore-submit" aria-label="Tìm kiếm">
              <Search size={19} aria-hidden="true" />
            </button>
            <input ref={searchInput} type="search" name="query" aria-label="Từ khóa tìm kiếm"
              data-global-search-input="true" autoComplete="off" value={draft}
              aria-invalid={!!validation || undefined} aria-describedby={validation ? "global-search-error" : undefined}
              onChange={event => {
                const value = event.target.value;
                if (!value && term) {
                  clearTerm();
                  return;
                }
                setDraft(value);
                if (validation && value.trim().length !== 1) setValidation("");
              }}
              placeholder="Tìm kiếm trên SNSQB" />
            {(draft || term) && <button type="button" className="x-icon-btn explore-clear" aria-label="Xóa từ khóa" onClick={clearTerm}>
              <X size={17} aria-hidden="true" />
            </button>}
          </form>
          {validation && <FieldFeedback id="global-search-error" message={validation} />}
        </div>
        <TabBar tabs={tabs} activeId={type}
          onChange={nextType => changeSearch({ ...(term ? { query: term } : {}), type: nextType })}
          ariaLabel="Loại kết quả tìm kiếm" />
      </StickyHeader>

      <div className="explore-body">
        {recordSearch.isError && <p role="status" className="x-filter-hint">Chưa lưu được lượt tìm kiếm này.</p>}

        {!trimmedTerm ? (
          <>
            {saved.isPending && <Loading label="Đang tải lịch sử tìm kiếm…" />}
            {saved.isError && <QueryError error={saved.error} retry={() => void saved.refetch()} />}
            {!!recent.length && <section className="explore-discovery" aria-labelledby="explore-recent">
              <h2 id="explore-recent"><Clock size={18} aria-hidden="true" /> Tìm kiếm gần đây</h2>
              <ul>
                {recent.map((item, index) => (
                  <li className="explore-keyword-row" key={item.saved_search_id ?? index}>
                    <button type="button" className="explore-keyword" onClick={() => runSearch(item.query_text ?? "")}>
                      <Clock size={18} aria-hidden="true" /><span>{item.query_text}</span>
                    </button>
                    {validId(item.saved_search_id) && <button type="button" className="x-icon-btn"
                      aria-label={`Xóa ${item.query_text} khỏi lịch sử`} disabled={removeSaved.isPending}
                      onClick={() => {
                        if (!validId(item.saved_search_id)) return;
                        removeSaved.reset();
                        setSavedTarget({ id: item.saved_search_id, keyword: item.query_text || "" });
                      }}>
                      <X size={17} aria-hidden="true" />
                    </button>}
                  </li>
                ))}
              </ul>
            </section>}
            {!!trending.length && <section className="explore-discovery" aria-labelledby="explore-trending">
              <h2 id="explore-trending"><TrendingUp size={18} aria-hidden="true" /> Đang được tìm kiếm</h2>
              <ul>
                {trending.map(keyword => <li className="explore-keyword-row" key={keyword}>
                  <button type="button" className="explore-keyword" onClick={() => runSearch(keyword)}>
                    <Search size={15} aria-hidden="true" /><span>{keyword}</span>
                  </button>
                </li>)}
              </ul>
            </section>}
          </>
        ) : trimmedTerm.length < 2 ? null : query.isPending ? <Loading label="Đang tìm kiếm…" /> : (
          <>
            {query.data && <div className="explore-summary" aria-live="polite">
              <h2>Kết quả cho <span>“{trimmedTerm}”</span></h2>
              {typeof total === "number" && <span>{resultNumber.format(total)} kết quả</span>}
            </div>}
            {!items.length && !query.isError && <EmptyState title="Chưa tìm thấy kết quả" />}
            {groups.map(({ kind, items: results }) => {
              const Icon = typeIcons[kind];
              return (
                <section className="explore-result-group" key={kind} aria-label={typeLabels[kind]} data-kind={kind}>
                  {type === "ALL" && <h2 className="explore-result-kind"><Icon size={16} aria-hidden="true" />{typeLabels[kind]}</h2>}
                  <div className="x-post-list explore-result-list">
                    {results.map(item => {
                      const key = `${item.type}-${searchResultId(item)}`;
                      if (item.type === "USER" && item.user) return <SearchPerson key={key} user={item.user} backTo={backTo} />;
                      if (item.type === "POST" && item.post) return <SearchPost key={key} result={item.post} />;
                      return <Suspense key={key} fallback={<Loading label="Đang mở kết quả học tập…" />}>
                        <AcademicSearchResult item={item} />
                      </Suspense>;
                    })}
                  </div>
                </section>
              );
            })}
            {query.isError && <QueryError error={query.error} retry={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())} />}
            <LoadMore hasNext={!!query.hasNextPage} pending={query.isFetchingNextPage} load={() => void query.fetchNextPage()} />
          </>
        )}
      </div>
      {savedTarget && <ConfirmDialog title="Xóa khỏi lịch sử tìm kiếm?"
        description={`Từ khóa “${savedTarget.keyword}” sẽ bị xóa khỏi lịch sử của bạn.`}
        confirmLabel="Xóa khỏi lịch sử"
        pending={removeSaved.isPending}
        error={removeSaved.isError ? errorMessage(removeSaved.error) : undefined}
        onConfirm={() => removeSaved.mutate(savedTarget.id)}
        onClose={() => { removeSaved.reset(); setSavedTarget(undefined); }}
      />}
    </div>
  );
}
