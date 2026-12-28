import { ArrowRight, Heart, ListChecks, Pencil, MessageCircle } from "lucide-react";
import { Link } from "react-router";
import { Button } from "../../components/teaching/ui/button";
import { validId } from "../../lib/cursor";
import { LearningSessionStatus } from "./LearningSessionStatus";

type LearningQuestionSet = {
  id?: number;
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

  const url = `/${submission ? "submissions" : "practice"}/${set.id}`;
  const metadata = [
    submission && set.status === "RESOLVED" && set.approvedCount != null
      ? `${set.approvedCount}${set.questionCount != null ? `/${set.questionCount}` : ""} câu được duyệt`
      : set.questionCount != null ? `${set.questionCount} câu hỏi` : undefined,
    submission ? set.context : undefined,
    createdAt,
  ].filter(Boolean);

  return (
    <article className="learning-set-card" data-submission={submission || undefined}>
      <header className="learning-set-title">
        <div>
          <h2>{submission && validId(set.id)
            ? <Link to={url} state={{ backTo }}>{title}<ArrowRight size={15} aria-hidden="true" /></Link>
            : title}</h2>
          {(set.subjectName || set.subjectCode) && <p className="learning-list-meta">{set.subjectName || set.subjectCode}</p>}
        </div>
        {set.status && (submission || set.status !== "RESOLVED") && <LearningSessionStatus value={set.status} />}
      </header>
      {!submission && set.description?.trim() && <p className="learning-set-description">{set.description}</p>}
      <footer className="learning-set-footer">
        <div className="learning-list-meta learning-set-activity">
          {submission ? metadata.join(" · ") : <>
            {set.questionCount != null && <span className="learning-set-count"><ListChecks size={15} aria-hidden="true" /> {set.questionCount} câu hỏi</span>}
            {createdAt && <time dateTime={set.createdAt}>{createdAt}</time>}
          </>}
          {(set.reactions ?? 0) > 0 && <span title="Cảm xúc"><Heart size={14} aria-hidden="true" /><span className="sr-only">Cảm xúc: </span>{set.reactions}</span>}
          {(set.comments ?? 0) > 0 && <span title="Bình luận"><MessageCircle size={14} aria-hidden="true" /><span className="sr-only">Bình luận: </span>{set.comments}</span>}
        </div>
        {validId(set.id) && <div className="learning-card-actions">
          {!submission && <Button asChild variant="secondary" className="learning-set-action">
            <Link to={url} state={{ backTo }} aria-label={`${action}: ${title}`}>{action}<ArrowRight size={15} aria-hidden="true" /></Link>
          </Button>}
          {submission && set.status === "PENDING" && <Button asChild variant="ghost" className="learning-set-edit">
            <Link to={`/submissions/${set.id}/edit`} state={{ backTo }} aria-label={`Chỉnh sửa: ${title}`}>
              <Pencil size={15} aria-hidden="true" /> Sửa
            </Link>
          </Button>}
          {submission && set.status === "RESOLVED" && (set.approvedCount ?? 0) > 0 && <Button asChild variant="secondary">
            <Link to={`/practice/${set.id}`} state={{ backTo }} aria-label={`Luyện tập: ${title}`}>Luyện tập</Link>
          </Button>}
        </div>}
      </footer>
    </article>
  );
}


export function LearningSetSkeletons({ label, list = false }: { label: string; list?: boolean }) {
  return <div className={list ? "learning-contribution-list" : "learning-set-grid"} role="status" aria-label={label}>
    {[0, 1, 2, 3].map(index => <div key={index} className="learning-set-card learning-set-skeleton" aria-hidden="true">
      <span /><span />
    </div>)}
  </div>;
}
