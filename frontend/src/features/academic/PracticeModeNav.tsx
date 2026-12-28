import { ArrowLeft } from "lucide-react";
import { Link, useLocation } from "react-router";

export function PracticeModeNav({ mode, term }: {
  mode: "questions" | "bank-sets";
  term: string;
}) {
  const { state } = useLocation();
  const incoming = state?.catalogReturn;
  const catalogUrl = typeof incoming === "string" && /^\/practice-catalog(?:\?|$)/.test(incoming)
    ? incoming
    : mode === "bank-sets" && term ? `/practice-catalog?${new URLSearchParams({ q: term })}` : "/practice-catalog";

  return <div className="learning-subnav learning-bank-return">
    <Link className="button button-secondary" to={catalogUrl}>
      <ArrowLeft size={16} aria-hidden="true" /> Về kho luyện tập
    </Link>
    <h2>{mode === "questions" ? "Tìm theo câu hỏi" : "Tìm kiếm bộ câu hỏi"}</h2>
  </div>;
}
