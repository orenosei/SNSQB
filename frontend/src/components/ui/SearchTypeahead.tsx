import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Clock, FileText, Search, TrendingUp, X } from "lucide-react";
import { useNavigate } from "react-router";
import { Avatar } from "../Avatar";
import { ConfirmDialog } from "../ConfirmDialog";
import { errorMessage } from "../../lib/api";
import {
  deleteSavedSearch,
  getSavedSearches,
  saveSearch,
  searchItems,
  useSearch,
} from "../../features/search/api";
import { validId } from "../../lib/cursor";
import { useDebounce } from "../../lib/useDebounce";
import { visibleTrendingSearches } from "../../features/search/trending";

interface SuggestionItem {
  id: string;
  label: string;
  sublabel?: string;
  to: string;
  kind: "recent" | "trending" | "user" | "post" | "academic" | "submit";
  savedSearchId?: number;
  avatarName?: string;
  avatarUrl?: string;
  searchText?: string;
}

export function SearchTypeahead({
  placeholder = "Tìm kiếm",
  ariaLabel = "Tìm kiếm trong SNSQB",
  initialQuery = "",
}: {
  placeholder?: string;
  ariaLabel?: string;
  initialQuery?: string;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = value.trim();
  const debounced = useDebounce(trimmed, 320);

  const saved = useQuery({
    queryKey: ["saved-searches"],
    queryFn: getSavedSearches,
    enabled: open,
  });

  const live = useSearch(open && debounced === trimmed ? debounced : "", "ALL");

  const [savedTarget, setSavedTarget] = useState<{ id: number; keyword: string }>();
  const removeSaved = useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () => {
      setSavedTarget(undefined);
      void client.invalidateQueries({ queryKey: ["saved-searches"] });
    },
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const suggestions = useMemo<SuggestionItem[]>(() => {
    if (!trimmed) {
      const recent = (saved.data?.saved_searches || [])
        .filter((item) => item.query_text)
        .slice(0, 6)
        .map((item) => ({
          id: `recent-${item.saved_search_id ?? item.query_text}`,
          label: item.query_text!,
          to: `/search?query=${encodeURIComponent(item.query_text!)}&type=ALL`,
          kind: "recent" as const,
          savedSearchId: item.saved_search_id,
          searchText: item.query_text!,
        }));
      const trending = visibleTrendingSearches(saved.data?.trending_searches)
        .slice(0, 5)
        .map((term) => ({
          id: `trending-${term}`,
          label: term,
          to: `/search?query=${encodeURIComponent(term)}&type=ALL`,
          kind: "trending" as const,
          searchText: term,
        }));
      return [...recent, ...trending];
    }

    const rawItems = searchItems(live.data?.pages);
    const users: SuggestionItem[] = [];
    const others: SuggestionItem[] = [];

    for (const item of rawItems) {
      if (item.type === "USER" && item.user && validId(item.user.user_id) && users.length < 4) {
        users.push({
          id: `user-${item.user.user_id}`,
          label: item.user.full_name || `Người dùng #${item.user.user_id}`,
          sublabel: item.user.school_faculty || item.user.bio || "Thành viên SNSQB",
          to: `/users/${item.user.user_id}`,
          kind: "user",
          avatarName: item.user.full_name,
          avatarUrl: item.user.avatar_url,
        });
      } else if (item.type === "POST" && item.post && validId(item.post.post_id) && others.length < 4) {
        others.push({
          id: `post-${item.post.post_id}`,
          label: item.post.content || "Bài viết",
          sublabel: item.post.author_name ? `Bài viết · ${item.post.author_name}` : "Bài viết",
          to: `/posts/${item.post.post_id}`,
          kind: "post",
        });
      } else if (item.type === "QUESTION" && item.question && others.length < 4) {
        others.push({
          id: `question-${item.question.question_id}`,
          label: item.question.content || "Câu hỏi",
          sublabel: item.question.subject_name ? `Câu hỏi · ${item.question.subject_name}` : "Ngân hàng câu hỏi",
          to: `/question-bank?type=QUESTION&query=${encodeURIComponent(trimmed)}`,
          kind: "academic",
        });
      } else if (item.type === "SUBJECT" && item.subject && validId(item.subject.subject_id) && others.length < 4) {
        others.push({
          id: `subject-${item.subject.subject_id}`,
          label: item.subject.subject_name || "Môn học",
          sublabel: item.subject.subject_code,
          to: `/practice-catalog?subject=${item.subject.subject_id}`,
          kind: "academic",
        });
      } else if (item.type === "SESSION" && item.session && validId(item.session.session_id) && others.length < 4) {
        others.push({
          id: `session-${item.session.session_id}`,
          label: item.session.title || "Bộ câu hỏi",
          sublabel: item.session.subject_name ? `Bộ đề · ${item.session.subject_name}` : "Luyện tập",
          to: `/practice/${item.session.session_id}`,
          kind: "academic",
        });
      }
    }

    return [
      ...users,
      ...others,
      {
        id: "submit-all",
        label: `Tìm kiếm “${trimmed}”`,
        to: `/search?query=${encodeURIComponent(trimmed)}&type=ALL`,
        kind: "submit",
        searchText: trimmed,
      },
    ];
  }, [trimmed, saved.data, live.data]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [debounced, open]);

  function commitSearch(queryText: string) {
    const q = queryText.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/search?query=${encodeURIComponent(q)}&type=ALL`);
    if (q.length >= 2) {
      void saveSearch(q).then(
        () => client.invalidateQueries({ queryKey: ["saved-searches"] }),
        () => undefined,
      );
    }
  }

  function selectItem(item: SuggestionItem) {
    setOpen(false);
    if (item.searchText) {
      setValue(item.searchText);
      void saveSearch(item.searchText).then(
        () => client.invalidateQueries({ queryKey: ["saved-searches"] }),
        () => undefined,
      );
    }
    navigate(item.to);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      selectItem(suggestions[activeIndex]);
      return;
    }
    commitSearch(value);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open || !suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    }
  }

  const showLiveSkeleton = !!trimmed && (trimmed !== debounced || live.isFetching);
  const showPopover = open && (!!trimmed || saved.isPending || suggestions.length > 0);

  return (
    <div className="x-typeahead-wrap" ref={wrapRef}>
      <form
        className="x-search-pill"
        role="search"
        aria-label="Tìm kiếm nhanh"
        onSubmit={handleSubmit}
      >
        <Search size={18} className="x-search-pill-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          name="query"
          type="search"
          autoComplete="off"
          data-global-search-input="true"
          aria-label={ariaLabel}
          aria-expanded={showPopover}
          aria-autocomplete="list"
          placeholder={placeholder}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setValue(event.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button
            type="button"
            className="x-icon-btn"
            style={{ width: 24, height: 24 }}
            aria-label="Xóa từ khóa"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
      </form>

      {showPopover && (
        <div
          className="x-typeahead-popover"
          role="listbox"
          aria-label="Gợi ý tìm kiếm"
        >
          {!trimmed ? (
            <>
              {saved.isPending ? (
                <div className="x-typeahead-skeletons" aria-hidden="true">
                  <span className="x-shimmer-line" />
                  <span className="x-shimmer-line short" />
                </div>
              ) : (
                <>
                  {suggestions.some((s) => s.kind === "recent") && (
                    <p className="x-typeahead-heading">Tìm kiếm gần đây</p>
                  )}
                  {suggestions.map((item, idx) => {
                    const showTrendingHeader =
                      item.kind === "trending" &&
                      (idx === 0 || suggestions[idx - 1]?.kind !== "trending");
                    return (
                      <div key={item.id}>
                        {showTrendingHeader && (
                          <p className="x-typeahead-heading">Đang được tìm kiếm</p>
                        )}
                        <div
                          role="option"
                          aria-selected={activeIndex === idx}
                          className={`x-typeahead-item ${activeIndex === idx ? "x-typeahead-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectItem(item);
                          }}
                        >
                          <span className="x-typeahead-icon" aria-hidden="true">
                            {item.kind === "recent" ? (
                              <Clock size={17} />
                            ) : (
                              <TrendingUp size={17} />
                            )}
                          </span>
                          <span className="x-typeahead-text">
                            <strong>{item.label}</strong>
                          </span>
                          {item.kind === "recent" && validId(item.savedSearchId) && (
                            <button
                              type="button"
                              className="x-typeahead-remove"
                              aria-label={`Xóa ${item.label}`}
                              disabled={removeSaved.isPending}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!validId(item.savedSearchId)) return;
                                removeSaved.reset();
                                setSavedTarget({ id: item.savedSearchId, keyword: item.label });
                              }}
                            >
                              <X size={15} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </>
          ) : (
            <>
              {showLiveSkeleton && (
                <div className="x-typeahead-skeletons" aria-hidden="true">
                  <span className="x-shimmer-line" />
                  <span className="x-shimmer-line short" />
                </div>
              )}
              {suggestions.map((item, idx) => (
                <div
                  key={item.id}
                  role="option"
                  aria-selected={activeIndex === idx}
                  className={`x-typeahead-item ${activeIndex === idx ? "x-typeahead-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectItem(item);
                  }}
                >
                  {item.kind === "user" ? (
                    <Avatar name={item.avatarName} url={item.avatarUrl} />
                  ) : (
                    <span className="x-typeahead-icon" aria-hidden="true">
                      {item.kind === "post" ? (
                        <FileText size={17} />
                      ) : item.kind === "academic" ? (
                        <BookOpen size={17} />
                      ) : (
                        <Search size={17} />
                      )}
                    </span>
                  )}
                  <span className="x-typeahead-text">
                    <strong>{item.label}</strong>
                    {item.sublabel && <small>{item.sublabel}</small>}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      )}
      {savedTarget && <ConfirmDialog
        title="Xóa khỏi lịch sử tìm kiếm?"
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
