import { useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { ChevronDown, Star } from "lucide-react";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { Avatar } from "../../components/Avatar";
import { TabBar } from "../../components/ui/TabBar";
import { useToast } from "../../components/ui/Toast";
import { CommentSection } from "../posts/Comments";
import { type ApiEnvelope, errorMessage } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import { QuestionReport } from "./QuestionActions";
import { rateQuestion, useQuestionStats, useRatings } from "./api";

import { ErrorReportReview } from "./ErrorReportReview";
import type { MyInteractionDto } from "./types";

export function QuestionInsights({
  questionId,
  interaction,
  withdrawn,
  canRate = true,
  withDiscussion = false,
  compact = false,
}: {
  questionId: number;
  interaction?: MyInteractionDto;
  withdrawn?: boolean;
  canRate?: boolean;
  withDiscussion?: boolean;
  compact?: boolean;
}) {
  const toast = useToast();
  const ratingField = useId();
  const discussionPanel = useId();
  const ratingsPanel = useId();
  const insightsBody = useId();
  const [expanded, setExpanded] = useState(!compact);
  const [tab, setTab] = useState("ratings");
  const [visitedDiscussion, setVisitedDiscussion] = useState(false);
  const stats = useQuestionStats(questionId);
  const ratings = useRatings(questionId);
  const [rating, setRating] = useState("4");
  const [comment, setComment] = useState("");
  const client = useQueryClient();
  const reviewer = useProfile().data?.role === "LECTURER";
  const mutation = useMutation({
    mutationFn: () =>
      rateQuestion(questionId, {
        rating: Number(rating),
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      }),
    onSuccess: async () => {
      toast.success("Đã gửi đánh giá.");
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["academic", "stats", questionId],
        }),
        client.invalidateQueries({
          queryKey: ["academic", "ratings", questionId],
        }),
        client.invalidateQueries({ queryKey: ["academic", "practice"] }),
      ]);
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (
      !mutation.isPending &&
      Number.isInteger(Number(rating)) &&
      Number(rating) >= 0 &&
      Number(rating) <= 4
    )
      mutation.mutate();
  }
  const items = ratings.data?.pages.flatMap((page) => page.items || []) ?? [];
  const hasRated = !canRate || mutation.isSuccess;
  const average = stats.data?.rating_summary?.total_ratings !== 0 ? stats.data?.rating_summary?.avg_rating : undefined;
  const total = stats.data?.total_answer;
  const rate = stats.data?.correct_rate;
  const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });

  return (
    <section className={compact ? "question-insights learning-insights" : "question-insights"} aria-label="Đánh giá và thảo luận câu hỏi">
      <header className="question-insights-header">
        <div>
          <h3>{compact ? "Đánh giá và thảo luận" : "Đánh giá câu hỏi"}</h3>
          {compact && !stats.isPending && !stats.error && (
            <p className="learning-insights-summary">
              {average != null && <span><Star size={14} aria-hidden="true" /><strong>{average}/4</strong></span>}
              {total != null && <span>{total} lượt trả lời</span>}
              {rate != null && <span>{percent.format(rate)} trả lời đúng</span>}
            </p>
          )}
        </div>
        <div className={compact ? "learning-insights-actions" : undefined}>
          {!withdrawn && interaction?.can_report !== false && <QuestionReport key={questionId} questionId={questionId} initialDescription={interaction?.report_description} />}
          {compact && <button type="button" className="x-icon-btn learning-insights-expand" aria-controls={insightsBody}
            aria-expanded={expanded} aria-label={expanded ? "Thu gọn đánh giá và thảo luận" : "Mở đánh giá và thảo luận"}
            onClick={() => setExpanded(!expanded)}><ChevronDown size={18} aria-hidden="true" /></button>}
        </div>
      </header>
      {interaction?.reported && <p>Đã báo lỗi{interaction.report_description ? ` · ${interaction.report_description}` : ""}</p>}
      {reviewer && <ErrorReportReview key={questionId} questionId={questionId} />}
      {stats.isPending ? (
        <Loading label="Đang tải thống kê…" />
      ) : stats.error ? (
        <QueryError error={stats.error} retry={() => void stats.refetch()} />
      ) : !compact && (
        <div className="question-stats">
          <div>
            <strong>{stats.data?.total_answer ?? "—"}</strong>
            <span>Lượt trả lời</span>
          </div>
          <div>
            <strong>
              {stats.data?.correct_rate === undefined
                ? "—"
                : new Intl.NumberFormat("vi-VN", {
                    style: "percent",
                    maximumFractionDigits: 1,
                  }).format(stats.data.correct_rate)}
            </strong>
            <span>Tỷ lệ trả lời đúng</span>
          </div>
          <div>
            <strong>{stats.data?.rating_summary?.total_ratings === 0
                ? "—"
                : stats.data?.rating_summary?.avg_rating ?? "—"}</strong>
            <span>Đánh giá trung bình</span>
          </div>
        </div>
      )}
      <div id={compact ? insightsBody : undefined} hidden={!expanded}>
      {withDiscussion && (
        <TabBar
          ariaLabel="Trao đổi về câu hỏi"
          tabs={[
            { id: "ratings", label: "Nhận xét", panelId: ratingsPanel },
            { id: "discussion", label: "Thảo luận", panelId: discussionPanel },
          ]}
          activeId={tab}
          onChange={(id) => {
            setTab(id);
            if (id === "discussion") setVisitedDiscussion(true);
          }}
        />
      )}
      <div
        id={withDiscussion ? ratingsPanel : undefined}
        hidden={tab !== "ratings"}
        role={withDiscussion ? "tabpanel" : undefined}
        aria-label={withDiscussion ? "Nhận xét" : undefined}
      >
        {hasRated ? <p className="question-rating-status">Bạn đã đánh giá câu hỏi này.</p> : (
          <form
            className="rating-form"
            onSubmit={submit}
            aria-label="Đánh giá câu hỏi"
          >
            <fieldset className="question-rating-picker" disabled={mutation.isPending}>
              <legend>Mức đánh giá</legend>
              <div className="question-rating-options">
                {[0, 1, 2, 3, 4].map((score) => (
                  <label key={score} className={score > 0 && score <= Number(rating) ? "rating-selected" : undefined}>
                    <input
                      type="radio"
                      name={ratingField}
                      aria-label={`${score} / 4`}
                      checked={Number(rating) === score}
                      onChange={() => setRating(String(score))}
                    />
                    {score === 0 ? <span aria-hidden="true">0</span> : (
                      <Star size={21} fill={score <= Number(rating) ? "currentColor" : "none"} aria-hidden="true" />
                    )}
                  </label>
                ))}
                <span className="question-rating-score">{rating}/4</span>
              </div>
            </fieldset>
            <label>
              Nhận xét (tùy chọn)
              <textarea
                rows={compact ? 2 : 3}
                placeholder="Bạn nghĩ gì về câu hỏi này?"
                maxLength={500}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                disabled={mutation.isPending}
              />
            </label>
            <button
              className={compact ? "button button-secondary" : "button button-primary"}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Đang gửi…" : "Gửi đánh giá"}
            </button>
          </form>
        )}
        {mutation.isError && (
          <ErrorNotice
            message={
              axios.isAxiosError<ApiEnvelope<unknown>>(mutation.error) &&
              mutation.error.response?.status === 400 &&
              typeof mutation.error.response.data?.message === "string"
                ? mutation.error.response.data.message.trim() || errorMessage(mutation.error)
                : errorMessage(mutation.error)
            }
          />
        )}
        <div className="rating-list">
          {ratings.isPending && <Loading label="Đang tải nhận xét…" />}
          {!ratings.isPending && !ratings.isError && items.length === 0 && (
            <p className="question-rating-status">Chưa có nhận xét.</p>
          )}
          {items.map((item, index) => {
            const name = item.full_name || (validId(item.user_id) ? `Thành viên #${item.user_id}` : "Thành viên");
            return (
              <article className="question-rating-reply" key={`${item.user_id}-${index}`}>
                <Avatar name={item.full_name || item.username || "Thành viên"} url={item.avatar_url} />
                <div className="question-rating-reply-body">
                  <div className="question-rating-meta">
                    <strong>{name}</strong>
                    {item.username && <span>@{item.username.replace(/^@/, "")}</span>}
                    {item.created_at && <time dateTime={item.created_at}>{formatTime(item.created_at)}</time>}
                  </div>
                  {item.rating !== undefined && (
                    <span className="question-rating-value">
                      <Star size={14} aria-hidden="true" /> {item.rating}/4
                    </span>
                  )}
                  {item.is_error && <span className="question-rating-score"> · Báo lỗi</span>}
                  {item.comment && <p>{item.comment}</p>}
                </div>
              </article>
            );
          })}
          {ratings.isError && (
            <QueryError
              error={ratings.error}
              retry={() => void ratings.refetch()}
            />
          )}
          <LoadMore
            hasNext={!!ratings.hasNextPage}
            pending={ratings.isFetchingNextPage}
            load={() => void ratings.fetchNextPage()}
          />
        </div>
      </div>
      {withDiscussion && (
        <div id={discussionPanel} hidden={tab !== "discussion"} role="tabpanel" aria-label="Thảo luận">
          {visitedDiscussion && <CommentSection postId={questionId} targetType="QUESTION" embedded={compact} />}
        </div>
      )}
      </div>
    </section>
  );
}
