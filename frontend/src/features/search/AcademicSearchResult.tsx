import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Link, useLocation } from "react-router";
import { validId } from "../../lib/cursor";
import type { SearchResultItemDto } from "../social/types";
import { QuestionContent, StatusBadge } from "../academic/components";
import { QuestionInsights } from "../academic/QuestionInsights";
import { DiscussionToggle } from "../posts/DiscussionToggle";

const difficultyLabels = { EASY: "Dễ", MEDIUM: "Trung bình", HARD: "Khó", UNCLASSIFIED: "Chưa phân loại" };
const ratingFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function AcademicSearchResult({ item }: { item: SearchResultItemDto }) {
  const { pathname, search } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [insights, setInsights] = useState(false);
  if (item.type === "QUESTION" && item.question) {
    const question = item.question;
    const difficulty = question.difficulty && difficultyLabels[question.difficulty];
    const rating = question.avg_rating;
    return (
      <article className="x-search-result">
        <div className="explore-result-meta">
          {question.subject_name && <span>{question.subject_name}</span>}
          {difficulty && <span>{difficulty}</span>}
          {typeof rating === "number" && Number.isFinite(rating) && (
            <span>{ratingFormat.format(rating)}/5{question.rating_count != null && ` · ${question.rating_count} đánh giá`}</span>
          )}
          {question.status && <StatusBadge value={question.status} />}
          {question.confirmed_error && <span>Đã thu hồi do sai sót</span>}
        </div>
        {question.question_code && <p className="explore-result-code">{question.question_code}</p>}
        {expanded ? (
          <>
            <QuestionContent
              content={question.content}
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
          </>
        ) : (
          <p className="post-content">{question.content}</p>
        )}
        <div className="explore-result-actions">
          <button type="button" className="text-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Thu gọn câu hỏi" : "Xem chi tiết câu hỏi"}
          </button>
          {validId(question.session_id) && !question.confirmed_error && (
            <Link className="home-study-action" to={`/practice/${question.session_id}`} state={{ backTo: pathname + search }}>
              Luyện tập
            </Link>
          )}
        </div>
      </article>
    );
  }
  if (item.type === "SESSION" && item.session) {
    const session = item.session;
    return (
      <article className="x-search-result">
        <h2>{session.title || "Bộ câu hỏi"}</h2>
        <div className="explore-result-meta">
          {session.subject_name && <span>{session.subject_name}</span>}
          {session.question_count != null && <span>{session.question_count} câu hỏi</span>}
          {session.status && <StatusBadge value={session.status} />}
        </div>
        {session.content && <p className="post-content">{session.content}</p>}
        {validId(session.session_id) && (
          <div className="explore-result-actions">
            <Link
              className="home-study-action"
              to={`/practice/${session.session_id}`}
              state={{ backTo: pathname + search }}
            >
              Luyện tập ngay
            </Link>
          </div>
        )}
      </article>
    );
  }
  if (item.type === "SUBJECT" && item.subject)
    return (
      <article className="x-search-result explore-subject-result">
        <span className="explore-result-icon"><BookOpen size={19} aria-hidden="true" /></span>
        <div>
          {item.subject.subject_code && <p className="explore-result-code">{item.subject.subject_code}</p>}
          <h2>{item.subject.subject_name || "Môn học"}</h2>
          {validId(item.subject.subject_id) && (
            <Link className="home-study-action" to={`/practice-catalog?subject=${item.subject.subject_id}`}
              state={{ backTo: pathname + search }}>
              Xem bộ luyện tập theo môn
            </Link>
          )}
        </div>
      </article>
    );
  return null;
}
