import { useEffect, useState } from "react";
import { useTheme } from "../../lib/theme";

export function WelcomeSplash() {
  const { isDark } = useTheme();
  const [phase, setPhase] = useState<"visible" | "leaving" | "done">("visible");

  useEffect(() => {
    const leaveTimer = setTimeout(() => setPhase("leaving"), 1750);
    const doneTimer = setTimeout(() => setPhase("done"), 2150);
    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      className={`x-welcome-splash ${phase === "leaving" ? "x-welcome-leaving" : ""}`}
      role="status"
      aria-label="Đang chào mừng đến với SNSQB"
      onClick={() => setPhase("done")}
    >
      <div className="x-welcome-stage">
        <div className="x-welcome-logo-wrap">
          <span className="x-welcome-aura" aria-hidden="true" />
          <img
            src={isDark ? "/logo-full-dark.png" : "/logo-full-light.png"}
            alt="SNSQB"
            className="x-welcome-wordmark"
          />
        </div>
        <p className="x-welcome-tagline">
          Cùng hỏi. Cùng hiểu. Cộng đồng học tập sinh viên
        </p>
        <div className="x-welcome-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
