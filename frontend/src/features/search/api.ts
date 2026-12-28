import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { api, type ApiEnvelope, unwrap } from "../../lib/api";
import { validId } from "../../lib/cursor";
import type { GlobalSearchResponseDto, SearchResultItemDto } from "../social/types";

export const searchTypes = [
  "ALL",
  "USER",
  "POST",
  "QUESTION",
  "SESSION",
  "SUBJECT",
] as const;
export type SearchType = (typeof searchTypes)[number];
export function nextSearchOffset(page: GlobalSearchResponseDto, previous?: number) {
  const offset = page.pagination?.after;
  // This endpoint returns a numeric offset. Do not count rendered or deduplicated rows.
  return page.pagination?.has_next && validId(offset) && offset > (previous ?? 0)
    ? offset : undefined;
}

export function searchResultId(item: SearchResultItemDto) {
  switch (item.type) {
    case "USER": return item.user?.user_id;
    case "POST": return item.post?.post_id;
    case "QUESTION": return item.question?.question_id;
    case "SESSION": return item.session?.session_id;
    case "SUBJECT": return item.subject?.subject_id;
  }
}

export function searchItems(pages: GlobalSearchResponseDto[] = []) {
  const seen = new Set<string>();
  return pages.flatMap((page) => page.items || []).filter((item) => {
    const id = searchResultId(item);
    if (!validId(id)) return false;
    const key = `${item.type}-${id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const previewTypes = ["SUBJECT", "USER", "POST", "QUESTION", "SESSION"] as const;
export type PreviewType = (typeof previewTypes)[number];

async function fetchSearch(query: string, type: SearchType, limit: number, signal: AbortSignal, after?: number) {
  return unwrap(await api.get<ApiEnvelope<GlobalSearchResponseDto>>("/search", {
    params: { query, type, after, limit }, signal,
  }));
}

export function useSearch(query: string, type: SearchType) {
  const normalized = query.trim();
  return useInfiniteQuery({
    queryKey: ["search", normalized, type],
    enabled: normalized.length >= 2,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => fetchSearch(normalized, type, 10, signal, pageParam),
    getNextPageParam: (last, _pages, cursor) => nextSearchOffset(last, cursor),
  });
}

const previewLimits = { SUBJECT: 4, USER: 3, POST: 3, QUESTION: 10, SESSION: 4 };

export function useSearchPreviews(query: string) {
  return useQueries({
    queries: previewTypes.map(type => ({
      queryKey: ["search", query, type, "preview"],
      enabled: query.length >= 2,
      queryFn: ({ signal }) => fetchSearch(query, type, previewLimits[type], signal),
    })),
  });
}

export function useSearchSuggestions(query: string, type: SearchType) {
  return useQuery({
    queryKey: ["search", query, type, "suggestions"],
    enabled: query.length >= 2,
    queryFn: ({ signal }) => fetchSearch(query, type, 5, signal),
  });
}

export interface SavedSearches {
  saved_searches?: Array<{
    saved_search_id?: number;
    query_text?: string;
    last_searched_at?: string;
  }>;
  trending_searches?: string[];
}
export async function getSavedSearches() {
  return unwrap(await api.get<ApiEnvelope<SavedSearches>>("/search/saved"));
}
export async function saveSearch(query: string) {
  return unwrap(await api.post<ApiEnvelope<unknown>>("/search/saved", { query }));
}
export async function deleteSavedSearch(id: number) {
  return unwrap(await api.delete<ApiEnvelope<unknown>>(`/search/saved/${id}`));
}
