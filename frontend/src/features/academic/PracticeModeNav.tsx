import { Link } from "react-router";

export function PracticeModeNav({ mode, term, subject }: {
  mode: "catalog" | "questions" | "bank-sets";
  term: string;
  subject?: number;
}) {
  const catalog = new URLSearchParams();
  if (term) catalog.set("q", term);
  if (subject !== undefined) catalog.set("subject", String(subject));
  function bank(type: "QUESTION" | "SESSION") {
    const params = new URLSearchParams({ type });
    if (term) params.set("query", term);
    return `/question-bank?${params}`;
  }

  const modes = [
    { label: "Bộ câu hỏi", to: catalog.size ? `/practice-catalog?${catalog}` : "/practice-catalog", active: mode !== "questions", current: mode === "catalog" },
    { label: "Câu hỏi lẻ", to: bank("QUESTION"), active: mode === "questions", current: mode === "questions" },
  ];

  return (
    <nav className="learning-practice-modes" aria-label="Chế độ luyện tập">
      <div className="learning-practice-mode-links">
        {modes.map(({ label, to, active, current }) => (
          <Link key={label} className="learning-practice-mode" to={to}
            data-active={active || undefined} aria-current={current ? "page" : undefined}>
            <span className="learning-practice-mode-sizer" aria-hidden="true">{label}</span>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      {mode === "bank-sets" ? <span className="learning-practice-source">Nguồn: Ngân hàng câu hỏi</span>
        : <Link className="learning-practice-source text-button" to={bank("SESSION")}>Tìm thêm bộ câu hỏi</Link>}
    </nav>
  );
}
