export function SearchHighlight({ text, query }: { text: string; query: string }) {
  const match = query.trim();
  const start = match.length >= 2
    ? text.toLocaleLowerCase("vi").indexOf(match.toLocaleLowerCase("vi"))
    : -1;
  if (start < 0) return <>{text}</>;
  return <>{text.slice(0, start)}<mark>{text.slice(start, start + match.length)}</mark>{text.slice(start + match.length)}</>;
}
