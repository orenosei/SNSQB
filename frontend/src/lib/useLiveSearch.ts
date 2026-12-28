import { useEffect, useRef } from "react";

export function useLiveSearch(value: string, search: (keyword: string) => void) {
  const latest = useRef(search);
  useEffect(() => {
    latest.current = search;
  });

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), [value]);

  return (input: string) => {
    window.clearTimeout(timer.current);
    const keyword = input.trim();
    if (keyword !== value) {
      timer.current = window.setTimeout(() => latest.current(keyword), keyword ? 300 : 0);
    }
  };
}
