import { Link } from "react-router";
import { useTheme } from "../lib/theme";

export function Brand({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { isDark } = useTheme();
  return (
    <Link
      to="/"
      className="x-brand-link"
      aria-label="SNSQB — Trang chủ"
    >
      {compact ? (
        <img
          src="/logo-cat.png"
          alt="SNSQB"
          className="x-brand-cat-img"
        />
      ) : (
        <img
          src={isDark ? "/logo-full-dark.png" : "/logo-full-light.png"}
          alt="SNSQB"
          className="x-brand-full-img"
        />
      )}
    </Link>
  );
}
