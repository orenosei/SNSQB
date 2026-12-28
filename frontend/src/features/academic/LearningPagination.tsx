import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocation, useSearchParams } from "react-router";

export const learningPageSize = 8;

export function useLearningPage<Page>(pages: Page[] | undefined) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const top = useRef<HTMLDivElement>(null);
  const length = pages?.length ?? 0;
  const index = Math.min(Math.max(0, (Number(params.get("page")) || 1) - 1), Math.max(0, length - 1));
  const current = Math.floor(index);
  function move(next: number) {
    setParams(previous => {
      const result = new URLSearchParams(previous);
      if (next === 0) result.delete("page");
      else result.set("page", String(next + 1));
      return result;
    }, { preventScrollReset: true, state });
    top.current?.scrollIntoView({ block: "start" });
  }
  return { current, length, page: pages?.[current], move, top };
}

export function LearningPagination({ current, length, move, hasNext, busy, load }: {
  current: number;
  length: number;
  move: (index: number) => void;
  hasNext: boolean;
  busy: boolean;
  load: () => Promise<{ data?: { pages: unknown[] }; isError: boolean }>;
}) {
  const next = current + 1;
  if (length < 2 && !hasNext) return null;
  return <nav className="learning-pagination" aria-label="Phân trang học liệu">
    <button className="button button-secondary" type="button" disabled={current === 0 || busy} onClick={() => move(current - 1)}>
      <ChevronLeft size={16} aria-hidden="true" /> Trước
    </button>
    <span aria-live="polite">Trang {current + 1}</span>
    <button className="button button-secondary" type="button" disabled={busy || (next >= length && !hasNext)}
      onClick={async () => {
        if (next < length) move(next);
        else {
          const from = window.location.href;
          const result = await load();
          if (window.location.href === from && !result.isError && (result.data?.pages.length ?? 0) > next) move(next);
        }
      }}>
      {busy ? "Đang tải…" : "Sau"} <ChevronRight size={16} aria-hidden="true" />
    </button>
  </nav>;
}
