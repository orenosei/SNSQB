import { ArrowRight, CalendarDays, Heart, MessageCircle } from "lucide-react";
import { Link } from "react-router";
import { Button } from "../../components/teaching/ui/button";
import { formatTime, validId } from "../../lib/cursor";
import { LearningSessionStatus } from "./LearningSessionStatus";

type LearningQuestionSet = {
  id?: number;
  code?: string;
  title?: string;
  description?: string;
  subjectCode?: string;
  subjectName?: string;
  questionCount?: number;
  approvedCount?: number;
  status?: string;
  context?: string;
  createdAt?: string;
  reactions?: number;
  comments?: number;
};

const dayFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });

export function LearningQuestionSetCard({ set, backTo, ready, submission }: {
  set: LearningQuestionSet;
  backTo: string;
  ready?: boolean;
  submission?: boolean;
}) {
  const title = set.title || "Bộ câu hỏi";
  const action = submission ? (set.status === "RESOLVED" ? "Xem kết quả" : "Xem chi tiết")
    : ready && set.questionCount !== 0 ? "Luyện tập" : "Mở bộ câu hỏi";
  const date = set.createdAt ? new Date(set.createdAt) : undefined;
  const createdAt = date && Number.isFinite(date.getTime()) ? dayFormat.format(date) : undefined;

  return (
    <article className="learning-set-card" data-submission={submission || undefined}>
      <div className="learning-set-kicker">
        {set.subjectCode && <span className="learning-subject-code">{set.subjectCode}</span>}
        {set.status && <LearningSessionStatus value={set.status} />}
      </div>
      <header className="learning-set-title">
        <h2>{title}</h2>
        {(set.subjectName || (!submission && set.questionCount != null)) && (
          <p className="learning-list-meta">
            {[set.subjectName, !submission && set.questionCount != null ? `${set.questionCount} câu hỏi` : undefined].filter(Boolean).join(" · ")}
          </p>
        )}
      </header>
      {set.description?.trim() && <p className="learning-set-description">{set.description}</p>}
      {submission && (set.approvedCount != null || set.questionCount != null) && (
        <div className="learning-set-review">
          {set.approvedCount != null
            ? <><strong>{set.approvedCount}{set.questionCount != null ? `/${set.questionCount}` : ""}</strong> câu được duyệt</>
            : <><strong>{set.questionCount}</strong> câu hỏi</>}
        </div>
      )}
      <footer className="learning-set-footer">
        <div className="learning-list-meta learning-set-activity">
          {set.context && <span>{set.context}</span>}
          {createdAt && <span><CalendarDays size={14} aria-hidden="true" /><time dateTime={set.createdAt} title={formatTime(set.createdAt)}>{createdAt}</time></span>}
          {set.reactions != null && <span title="Cảm xúc"><Heart size={14} aria-hidden="true" /><span className="sr-only">Cảm xúc: </span>{set.reactions}</span>}
          {set.comments != null && <span title="Bình luận"><MessageCircle size={14} aria-hidden="true" /><span className="sr-only">Bình luận: </span>{set.comments}</span>}
        </div>
        {set.code && !submission && <details className="learning-set-code-detail">
          <summary>Mã bộ</summary><code>{set.code}</code>
        </details>}
        {validId(set.id) && <Button asChild variant={submission ? "ghost" : "secondary"} className="learning-set-action">
          <Link to={`/${submission ? "submissions" : "practice"}/${set.id}`} state={{ backTo }}
            aria-label={`${action}: ${title}`}>{action}<ArrowRight size={15} aria-hidden="true" /></Link>
        </Button>}

      </footer>
    </article>
  );
}
