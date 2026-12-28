import { useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, FileQuestion, Layers, Star } from "lucide-react";
import { Link, useLocation } from "react-router";
import { validId } from "../../lib/cursor";
import type { SearchResultItemDto } from "../social/types";
import { QuestionContent, StatusBadge } from "../academic/components";
import { QuestionInsights } from "../academic/QuestionInsights";
import { SearchHighlight } from "./SearchHighlight";
import { DiscussionToggle } from "../posts/DiscussionToggle";

const difficultyLabels = { EASY: "Dễ", MEDIUM: "Trung bình", HARD: "Khó", UNCLASSIFIED: "Chưa phân loại" };
const ratingFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function AcademicSearchResult({ item, query = "", compact = false }: { item: SearchResultItemDto; query?: string; compact?: boolean }) {
  const { pathname, search } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [insights, setInsights] = useState(false);
  if (item.type === "QUESTION" && item.question) {
    const question = item.question;
    const difficulty = question.difficulty && question.difficulty !== "UNCLASSIFIED" && difficultyLabels[question.difficulty];
    const rating = question.avg_rating;
    return (
      <article className="x-search-result explore-academic-result" data-expanded={expanded || undefined}>
        <span className="explore-result-icon"><FileQuestion size={19} aria-hidden="true" /></span>
        <div className="explore-result-content">
          <h3><button type="button" className="explore-question-title" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <SearchHighlight text={question.content || "Câu hỏi"} query={query} />
            <ChevronDown size={16} aria-hidden="true" />
          </button></h3>
          <div className="explore-result-meta">
            {question.subject_name && <span className="explore-result-subject">{question.subject_name}</span>}
            {difficulty && <span>{difficulty}</span>}
            {typeof rating === "number" && Number.isFinite(rating) && (
              <span className="explore-result-rating"><Star size={13} aria-hidden="true" /> {ratingFormat.format(rating)}/5{question.rating_count != null && ` · ${question.rating_count} đánh giá`}</span>
            )}
            {question.status && <StatusBadge value={question.status} />}
            {question.confirmed_error && <span className="academic-badge status-rejected">Đã thu hồi do sai sót</span>}
          </div>
          <div className="explore-result-actions">
            {validId(question.session_id) && validId(question.question_id) && !question.confirmed_error && (
              <Link className="explore-result-link" to={`/practice/${question.session_id}?question_id=${question.question_id}`} state={{ backTo: pathname + search }}>
                Mở bộ tại câu này <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
          {expanded && (
            <div className="explore-result-expanded">
              <QuestionContent
                showStatement={false}
                images={question.image_urls}
                options={question.options}
              />
              {question.explanation && (
                <div className="answer-feedback">
                  <strong>Giải thích được công bố</strong>
                  <p>{question.explanation}</p>
                </div>
              )}
              {validId(question.question_id) && (
                <>
                  <button
                    className="text-button"
                    aria-expanded={insights}
                    onClick={() => setInsights(!insights)}
                  >
                    Thống kê và đánh giá
                  </button>
                  {insights && (
                    <QuestionInsights questionId={question.question_id} withdrawn={question.confirmed_error} />
                  )}
                  <DiscussionToggle id={question.question_id} type="QUESTION" />
                </>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }
  if (item.type === "SESSION" && item.session) {
    const session = item.session;
    return (
      <article className="x-search-result explore-academic-result explore-collection">
        <span className="explore-result-icon"><Layers size={19} aria-hidden="true" /></span>
        <div className="explore-result-content">
          <h3><SearchHighlight text={session.title || "Bộ câu hỏi"} query={query} /></h3>
          <div className="explore-result-meta">
            {session.subject_name && <span>{session.subject_name}</span>}
            {session.question_count != null && <span>{session.question_count} câu hỏi</span>}
            {session.status && (!compact || session.status !== "RESOLVED") && <StatusBadge value={session.status} />}
          </div>
          {session.content && <p className="post-content">{session.content}</p>}
          {validId(session.session_id) && (
            <div className="explore-result-actions">
              <Link
                className="explore-result-link"
                to={`/practice/${session.session_id}`}
                state={{ backTo: pathname + search }}
              >
                Luyện tập ngay <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </article>
    );
  }
  if (item.type === "SUBJECT" && item.subject)
    return (
      <article className="x-search-result explore-academic-result explore-course">
        <span className="explore-result-icon"><BookOpen size={19} aria-hidden="true" /></span>
        <div className="explore-result-content">
          <h3><SearchHighlight text={item.subject.subject_name || "Môn học"} query={query} /></h3>
          {item.subject.subject_code && <span className="explore-result-code">{item.subject.subject_code}</span>}
          {validId(item.subject.subject_id) && (
            <Link className="explore-result-link" to={`/practice-catalog?subject=${item.subject.subject_id}`}
              state={{ backTo: pathname + search }}>
              Khám phá môn học <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )}
        </div>
      </article>
    );
  return null;
}
