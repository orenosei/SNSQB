import { isAxiosError } from "axios";
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Clock, Search, TrendingUp, X } from "lucide-react";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router";
import { Loading } from "../../components/Feedback";
import { FieldFeedback } from "../../components/FieldFeedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { PageHeader } from "../../components/PageHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage, isAccessDenied } from "../../lib/api";
import { useDebounce } from "../../lib/useDebounce";
import { useSubjects, getAcademic } from "../academic/api";
import { validId } from "../../lib/cursor";
import { useRelationship } from "../people/api";
import { useProfile } from "../profile/api";
import { UserCard } from "../people/UserCard";
import { usePost } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import type { PostSearchResultDto, SearchResultItemDto, SessionSearchResultDto, UserSearchResultDto } from "../social/types";
import { deleteSavedSearch, getSavedSearches, saveSearch, searchTypes, searchItems, searchResultId, useSearch, useSearchPreviews, useSearchSuggestions, previewTypes, type PreviewType } from "./api";
import { SearchHighlight } from "./SearchHighlight";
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
const roleLabels = { STUDENT: "Sinh viên", LECTURER: "Giảng viên", ADMIN: "Quản trị viên" };
const tabs = searchTypes.map(id => ({ id, label: typeLabels[id] }));
const resultNumber = new Intl.NumberFormat("vi-VN");

function SearchPerson({ user, backTo, compact }: { user: UserSearchResultDto; backTo: string; compact: boolean }) {
  const viewer = useProfile();
  const isSelf = viewer.data?.user_id === user.user_id;
  const relationship = useRelationship(viewer.data && !isSelf && !compact ? user.user_id : undefined).data?.relationship_with_me;
  const identity = [user.student_lecturer_code, user.role && roleLabels[user.role]].filter(Boolean).join(" · ");
  const label = relationship?.friend ? "Bạn bè"
    : relationship?.friend_request_status === "PENDING" ? "Đang chờ kết bạn"
    : relationship?.following ? "Đang theo dõi"
    : "Xem hồ sơ";
  return <UserCard person={{ ...user, frame_url: user.avatar_frame_url }} backTo={backTo}
    subtitle={compact ? (user.role && roleLabels[user.role]) || user.school_faculty : identity || user.school_faculty}
    description={compact ? undefined : user.bio}>
    {validId(user.user_id) && !isSelf && !compact && <Link className="button button-secondary" to={`/users/${user.user_id}`} state={{ backTo }}>{label}</Link>}
  </UserCard>;
}

function SearchPost({ result, keyword, preview }: { result: PostSearchResultDto; keyword: string; preview: boolean }) {
  const post = usePost(result.post_id);
  if (isAccessDenied(post.error) || (isAxiosError(post.error) && post.error.response?.status === 404)) {
    return <p className="explore-post-unavailable">Bài viết này không còn khả dụng.</p>;
  }
  return <PostCard homeFeed compactPreview={preview} renderText={text => <SearchHighlight text={text} query={keyword} />} post={post.data ?? {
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

const scrollPositions = new Map<string, number>();

function resultLabel(item: SearchResultItemDto) {
  return item.user?.full_name || item.post?.content || item.question?.content || item.session?.title || item.subject?.subject_name;
}

function ResultSection({ kind, items, keyword, backTo, preview = false, total, onMore }: {
  kind: PreviewType; items: SearchResultItemDto[]; keyword: string; backTo: string;
  preview?: boolean; total?: number; onMore?: () => void;
}) {
  return <section className="explore-result-group" aria-label={typeLabels[kind]} data-kind={kind}>
    {preview && <div className="explore-section-head">
      <h2>{kind === "SUBJECT" ? "Môn học phù hợp" : typeLabels[kind]}</h2>
      {onMore && kind !== "USER" && kind !== "SESSION" && <button className="explore-result-link" type="button" onClick={onMore}
        aria-label={`Xem tất cả kết quả: ${typeLabels[kind]}`}>Xem tất cả <ArrowRight size={15} aria-hidden="true" /></button>}
    </div>}
    <div className="explore-result-list">
      {items.map(item => {
        const key = `${item.type}-${searchResultId(item)}`;
        if (item.type === "USER" && item.user) return <SearchPerson key={key} user={item.user} backTo={backTo} compact={preview} />;
        if (item.type === "POST" && item.post) return <SearchPost key={key} result={item.post} keyword={keyword} preview={preview} />;
        return <Suspense key={key} fallback={<ResultSkeleton kind={kind} />}>
          <AcademicSearchResult item={item} query={keyword} compact={preview && kind === "SESSION"} />
        </Suspense>;
      })}
    </div>
    {preview && (kind === "USER" || kind === "SESSION") && onMore && <button className="explore-result-link explore-panel-more"
      type="button" onClick={onMore} aria-label={`Xem tất cả kết quả: ${typeLabels[kind]}`}>
      Xem tất cả{total != null ? ` ${resultNumber.format(total)} ${typeLabels[kind].toLocaleLowerCase("vi")}` : ""}
      <ArrowRight size={15} aria-hidden="true" />
    </button>}
  </section>;
}

function ResultSkeleton({ kind }: { kind: PreviewType }) {
  return <div className="explore-skeleton" data-kind={kind} role="status" aria-label={`Đang tải ${typeLabels[kind].toLowerCase()}`}>
    <i /><span><i /><i /></span>
  </div>;
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { key: locationKey } = useLocation();
  const navigation = useNavigationType();
  const term = params.get("query") || "";
  const type = searchTypes.find(value => value === params.get("type")) || "ALL";
  const [draft, setDraft] = useState(term);
  const [validation, setValidation] = useState("");
  const [savedTarget, setSavedTarget] = useState<{ ids: number[]; keyword?: string }>();
  const searchInput = useRef<HTMLInputElement>(null);
  const tabStrip = useRef<HTMLDivElement>(null);
  const nextPageAnchor = useRef<HTMLDivElement>(null);
  const resultsBody = useRef<HTMLDivElement>(null);
  const [showAllTrending, setShowAllTrending] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestionsId = useId();

  useEffect(() => {
    setDraft(term);
    setValidation(term.trim().length === 1 ? "Vui lòng nhập từ 2 ký tự trở lên." : "");
  }, [term]);

  useLayoutEffect(() => {
    const strip = tabStrip.current?.querySelector<HTMLElement>(".x-tabs");
    const selected = strip?.querySelector<HTMLElement>(".x-tab-active");
    if (!strip || !selected) return;
    const rail = strip.getBoundingClientRect();
    const activeTab = selected.getBoundingClientRect();
    if (activeTab.right > rail.right) strip.scrollLeft += activeTab.right - rail.right + 8;
    else if (activeTab.left < rail.left) strip.scrollLeft -= rail.left - activeTab.left + 8;
  }, [type]);

  const trimmedTerm = term.trim();
  const query = useSearch(type === "ALL" ? "" : term, type);
  const previews = useSearchPreviews(type === "ALL" ? trimmedTerm : "");
  const debounced = useDebounce(draft.trim());
  const suggestions = useSearchSuggestions(suggesting && debounced === draft.trim() && debounced !== trimmedTerm ? debounced : "", type);
  const options = searchItems(suggestions.data ? [suggestions.data] : []).filter(resultLabel).slice(0, 5);
  const showSuggestions = suggesting && options.length > 0;
  const subjects = useSubjects(!trimmedTerm || (type === "ALL" && trimmedTerm.length >= 2));
  const practice = useQuery({
    queryKey: ["academic", "practice-catalog", "explore"],
    enabled: !trimmedTerm,
    queryFn: ({ signal }) => getAcademic<{ contents?: Array<SessionSearchResultDto & { question_counts?: number }> }>(
      "/sessions/practice-catalog", { limit: 3 }, signal),
  });
  const saved = useQuery({ queryKey: ["saved-searches"], queryFn: getSavedSearches, enabled: !trimmedTerm });
  const client = useQueryClient();
  const recordSearch = useMutation({
    mutationFn: saveSearch,
    onSuccess: () => void client.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
  const removeSaved = useMutation({
    mutationFn: async (ids: number[]) => {
      const results = await Promise.allSettled(ids.map(deleteSavedSearch));
      if (results.some(result => result.status === "rejected")) {
        await client.invalidateQueries({ queryKey: ["saved-searches"] });
        throw new Error("Chưa xóa được một số mục. Vui lòng thử lại.");
      }
    },
    onSuccess: () => {
      setSavedTarget(undefined);
      void client.invalidateQueries({ queryKey: ["saved-searches"] });
    },
  });

  const recent = saved.data?.saved_searches?.filter(item => item.query_text?.trim()) ?? [];
  const trending = visibleTrendingSearches(saved.data?.trending_searches);
  const items = searchItems(query.data?.pages);
  const total = query.data?.pages[0]?.total_hits;
  const matchingSubject = type === "ALL" && trimmedTerm.length >= 2 ? subjects.data?.find(subject =>
    validId(subject.subject_id) && subject.name?.toLocaleLowerCase("vi").includes(trimmedTerm.toLocaleLowerCase("vi"))) : undefined;
  const backTo = params.size ? `/search?${params}` : "/search";

  const pending = type === "ALL" ? previews.some(preview => preview.isPending) : query.isPending;
  const canLoad = query.hasNextPage && !query.isFetching && !query.isError;
  const fetchNext = query.fetchNextPage;
  useEffect(() => {
    const anchor = nextPageAnchor.current;
    if (!anchor || !canLoad || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        void fetchNext();
      }
    });
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [canLoad, fetchNext, items.length]);

  useLayoutEffect(() => {
    const destination = navigation === "POP" ? scrollPositions.get(locationKey) : undefined;
    window.scrollTo(0, destination ?? 0);
    const body = resultsBody.current;
    const observer = destination && body ? new ResizeObserver(() => {
      window.scrollTo(0, destination);
      if (window.scrollY >= destination - 1) observer?.disconnect();
    }) : undefined;
    if (body) observer?.observe(body);
    const finishRestore = () => observer?.disconnect();
    window.addEventListener("wheel", finishRestore, { passive: true });
    window.addEventListener("touchstart", finishRestore, { passive: true });
    let position = destination ?? 0;
    const record = () => { position = window.scrollY; };
    window.addEventListener("scroll", record, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("wheel", finishRestore);
      window.removeEventListener("touchstart", finishRestore);
      window.removeEventListener("scroll", record);
      scrollPositions.set(locationKey, position);
      if (scrollPositions.size > 60) {
        const first = scrollPositions.keys().next().value;
        if (first) scrollPositions.delete(first);
      }
    };
  }, [locationKey, navigation]);

  function changeSearch(values: Record<string, string>) {
    setSuggesting(false);
    setActive(-1);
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

  function pickSuggestion(item: SearchResultItemDto) {
    if (!item.type || item.type === "ALL") return;
    const keyword = (item.user?.full_name || item.subject?.subject_name || item.session?.title || draft).trim().slice(0, 120);
    if (keyword.length < 2) return;
    setValidation("");
    changeSearch({ query: keyword, type: item.type });
    recordSearch.mutate(keyword);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (showSuggestions && options[active]) pickSuggestion(options[active]);
    else runSearch(draft, true);
  }

  return (
    <div className="x-feed-page explore-page" data-search-type={type}>
      <PageHeader title="Khám phá">
        <div className="explore-search-header" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSuggesting(false); }}>
          <form className="x-search-pill explore-search" role="search" aria-label="Tìm kiếm trên SNSQB" onSubmit={submit}>
            <button type="submit" className="x-icon-btn explore-submit" aria-label="Tìm kiếm">
              <Search size={19} aria-hidden="true" />
            </button>
            <input ref={searchInput} type="search" name="query" aria-label="Từ khóa tìm kiếm"
              data-global-search-input="true" autoComplete="off" value={draft}
              role="combobox" aria-autocomplete="list" aria-expanded={showSuggestions}
              aria-controls={showSuggestions ? suggestionsId : undefined}
              aria-activedescendant={showSuggestions && options[active] ? `${suggestionsId}-${active}` : undefined}
              onFocus={() => setSuggesting(true)}
              onKeyDown={event => {
                if (event.key === "Escape") { setSuggesting(false); setActive(-1); }
                if (!options.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
                event.preventDefault();
                setSuggesting(true);
                setActive(index => event.key === "ArrowDown" ? (index + 1) % options.length : index <= 0 ? options.length - 1 : index - 1);
              }}
              aria-invalid={!!validation || undefined} aria-describedby={validation ? "global-search-error" : undefined}
              onChange={event => {
                const value = event.target.value;
                if (!value && term) {
                  clearTerm();
                  return;
                }
                setDraft(value);
                setSuggesting(true);
                setActive(-1);
                if (validation && value.trim().length !== 1) setValidation("");
              }}
              placeholder="Tìm người, bài viết, câu hỏi…" />
            {(draft || term) && <button type="button" className="x-icon-btn explore-clear" aria-label="Xóa từ khóa" onClick={clearTerm}>
              <X size={17} aria-hidden="true" />
            </button>}
          </form>
          {showSuggestions && <ul className="explore-suggestions" id={suggestionsId} role="listbox" aria-label="Gợi ý tìm kiếm">
            {options.map((item, index) => <li key={`${item.type}-${searchResultId(item)}`} id={`${suggestionsId}-${index}`}
              role="option" aria-selected={index === active} onMouseDown={event => event.preventDefault()}
              onClick={() => pickSuggestion(item)}>
              <Search size={16} aria-hidden="true" /><span><SearchHighlight text={resultLabel(item)!} query={draft} /></span>
              {item.type && <small>{typeLabels[item.type]}</small>}
            </li>)}
          </ul>}
          {validation && <FieldFeedback id="global-search-error" message={validation} />}
        </div>
        <div ref={tabStrip}>
          <TabBar tabs={tabs} activeId={type}
          onChange={nextType => changeSearch({ ...(term ? { query: term } : {}), type: nextType })}
          ariaLabel="Loại kết quả tìm kiếm" />
        </div>
      </PageHeader>

      <div className="explore-body" ref={resultsBody}>
        {recordSearch.isError && <p role="status" className="x-filter-hint">Chưa lưu được lượt tìm kiếm này.</p>}

        {!trimmedTerm ? (
          <>
            {saved.isPending && <Loading label="Đang tải lịch sử tìm kiếm…" />}
            {saved.isError && <QueryError error={saved.error} retry={() => void saved.refetch()} />}
            {!!recent.length && <section className="explore-discovery explore-history" aria-labelledby="explore-recent">
              <div className="explore-section-head">
                <h2 id="explore-recent">Tìm kiếm gần đây</h2>
                {recent.some(item => validId(item.saved_search_id)) && <button className="explore-result-link" type="button"
                  onClick={() => { removeSaved.reset(); setSavedTarget({ ids: recent.map(item => item.saved_search_id).filter(validId) }); }}>
                  Xóa tất cả
                </button>}
              </div>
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
                        setSavedTarget({ ids: [item.saved_search_id], keyword: item.query_text });
                      }}>
                      <X size={17} aria-hidden="true" />
                    </button>}
                  </li>
                ))}
              </ul>
            </section>}
            {!!subjects.data?.some(subject => validId(subject.subject_id)) && <div className="explore-landing-group">
              <div className="explore-section-head"><h2>Khám phá môn học</h2>
                <Link className="explore-result-link" to="/practice-catalog">Xem danh mục <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
              <ResultSection kind="SUBJECT" keyword="" backTo={backTo}
                items={subjects.data.filter(subject => validId(subject.subject_id)).slice(0, 4).map(subject => ({
                  type: "SUBJECT", subject: { subject_id: subject.subject_id, subject_name: subject.name, subject_code: subject.code },
                }))} />
            </div>}
            {!!practice.data?.contents?.some(set => validId(set.session_id)) && <div className="explore-landing-group">
              <div className="explore-section-head"><h2>Bộ câu hỏi luyện tập</h2>
                <Link className="explore-result-link" to="/practice-catalog">Xem kho luyện tập <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
              <ResultSection kind="SESSION" keyword="" backTo={backTo}
                items={practice.data.contents.filter(set => validId(set.session_id)).slice(0, 3).map(set => ({
                  type: "SESSION", session: { ...set, question_count: set.question_counts },
                }))} />
            </div>}
            {!!trending.length && <section className="explore-discovery explore-trending" aria-labelledby="explore-trending">
              <div className="explore-section-head">
                <h2 id="explore-trending"><TrendingUp size={17} aria-hidden="true" />Đang được tìm kiếm</h2>
                {trending.length > 5 && <button type="button" className="explore-result-link"
                  aria-expanded={showAllTrending} aria-controls="explore-trending-list"
                  onClick={() => setShowAllTrending(value => !value)}>
                  {showAllTrending ? "Thu gọn" : "Xem thêm"}
                </button>}
              </div>
              <ul id="explore-trending-list">
                {(showAllTrending ? trending : trending.slice(0, 5)).map(keyword =>
                  <li className="explore-keyword-row" key={keyword}>
                    <button type="button" className="explore-keyword" onClick={() => runSearch(keyword)}>
                      <Search size={15} aria-hidden="true" /><span>{keyword}</span>
                    </button>
                  </li>
                )}
              </ul>
            </section>}
          </>
        ) : trimmedTerm.length < 2 ? null : (
          <>
            <div className="explore-summary" aria-live="polite">
              <h2>Kết quả cho <span>“{trimmedTerm}”</span></h2>
              {type !== "ALL" && typeof total === "number" && <span>{resultNumber.format(total)} kết quả</span>}
            </div>
            {type === "ALL" ? <>
              <div className="explore-universal">
                {([["SUBJECT", "QUESTION", "POST"], ["USER", "SESSION"]] as const).map((column, index) => {
                  const groups = column.map(kind => {
                    const preview = previews[previewTypes.indexOf(kind)];
                    const results = searchItems(preview.data ? [preview.data] : []).filter(item => item.type === kind);
                    if (preview.isPending) return <ResultSkeleton key={kind} kind={kind} />;
                    if (preview.isError) return <section key={kind} aria-label={typeLabels[kind]}>
                      <QueryError error={preview.error} retry={() => void preview.refetch()} />
                    </section>;
                    if (!results.length && kind === "SUBJECT") {
                      const related = matchingSubject;
                      if (related) return <ResultSection key={kind} kind={kind} keyword={trimmedTerm} backTo={backTo} preview
                        items={[{ type: "SUBJECT", subject: { subject_id: related.subject_id, subject_name: related.name, subject_code: related.code } }]} />;
                    }
                    if (!results.length) return null;
                    const seen = new Set<string>();
                    const distinct = kind === "QUESTION" ? results.filter(item => {
                      const content = item.question?.content?.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
                      if (!content) return true;
                      if (seen.has(content)) return false;
                      seen.add(content);
                      return true;
                    }) : results;
                    const count = preview.data?.total_hits;
                    const limit = kind === "SUBJECT" ? 1 : 3;
                    const more = preview.data?.pagination?.has_next || results.length > limit ||
                      distinct.length < results.length || (count != null && count > Math.min(limit, distinct.length));
                    return <ResultSection key={kind} kind={kind} items={distinct.slice(0, limit)}
                      keyword={trimmedTerm} backTo={backTo} preview total={count}
                      onMore={more ? () => changeSearch({ query: term, type: kind }) : undefined} />;
                  });
                  return groups.some(Boolean) && <div className="explore-column" data-column={index === 0 ? "main" : "side"} key={index}>{groups}</div>;
                })}
              </div>
              {!pending && !matchingSubject && previews.every(preview => preview.isSuccess && !searchItems([preview.data]).length) &&
                <EmptyState title="Chưa tìm thấy kết quả" description="Thử một từ khóa khác hoặc nhập tên ngắn hơn." />}
            </> : <>
              {query.isPending && <ResultSkeleton kind={type} />}
              {!!items.length && <ResultSection kind={type} items={items} keyword={trimmedTerm} backTo={backTo} />}
              {query.isSuccess && !items.length &&
                <EmptyState title="Chưa tìm thấy kết quả" description="Thử từ khóa khác hoặc tìm trong tab Tất cả." />}
              {query.isError && <QueryError error={query.error} retry={() =>
                void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())} />}
              {query.hasNextPage && <div ref={nextPageAnchor}>
                <LoadMore hasNext pending={query.isFetchingNextPage} load={() => void query.fetchNextPage()} />
              </div>}
            </>}
          </>
        )}
      </div>
      {savedTarget && <ConfirmDialog title="Xóa khỏi lịch sử tìm kiếm?"
        description={savedTarget.keyword ? `Từ khóa “${savedTarget.keyword}” sẽ bị xóa khỏi lịch sử của bạn.` : "Các mục tìm kiếm đã lưu sẽ bị xóa khỏi lịch sử của bạn."}
        confirmLabel="Xóa khỏi lịch sử"
        pending={removeSaved.isPending}
        error={removeSaved.isError ? errorMessage(removeSaved.error) : undefined}
        onConfirm={() => removeSaved.mutate(savedTarget.ids)}
        onClose={() => { removeSaved.reset(); setSavedTarget(undefined); }}
      />}
    </div>
  );
}
