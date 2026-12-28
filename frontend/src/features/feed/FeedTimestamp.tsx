import { formatTime } from "../../lib/cursor";

const relative = new Intl.RelativeTimeFormat("vi-VN", { numeric: "auto", style: "short" });
const calendar = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric" });
const olderCalendar = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", year: "numeric" });

export function FeedTimestamp({ value }: { value?: string }) {
  const full = formatTime(value);
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return <span>{full}</span>;

  const now = new Date();
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const short = minutes < 0 || minutes >= 1440
    ? (date.getFullYear() === now.getFullYear() ? calendar : olderCalendar).format(date)
    : minutes === 0 ? "Vừa xong"
      : minutes < 60 ? relative.format(-minutes, "minute") : relative.format(-Math.floor(minutes / 60), "hour");

  return <time dateTime={value} title={full} aria-label={full}>{short}</time>;
}
