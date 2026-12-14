import { useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Star } from "lucide-react";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { Avatar } from "../../components/Avatar";
import { TabBar } from "../../components/ui/TabBar";
import { useToast } from "../../components/ui/Toast";
import { CommentSection } from "../posts/Comments";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { useProfile } from "../profile/api";
import { QuestionReport } from "./QuestionActions";
import { rateQuestion, useQuestionStats, useRatings } from "./api";

export function QuestionInsights({
  questionId,
  canRate = true,
  withDiscussion = false,
}: {
  questionId: number;
  canRate?: boolean;
  withDiscussion?: boolean;
}) {
  const toast = useToast();
  const ratingField = useId();
  const discussionPanel = useId();
  const ratingsPanel = useId();
  const [tab, setTab] = useState("ratings");
  const [visitedDiscussion, setVisitedDiscussion] = useState(false);
  const stats = useQuestionStats(questionId);
  const ratings = useRatings(questionId);
  const [rating, setRating] = useState("4");
  const [comment, setComment] = useState("");
  const client = useQueryClient();
  const reviewer = useProfile().data?.role === "LECTURER";
  const [reviewed, setReviewed] = useState<number[]>([]);
  const reviewError = useMutation({
    mutationFn: async ({
      userId,
      confirmed,
    }: {
      userId: number;
      confirmed: boolean;
    }) =>
      unwrap(
        await api.post<ApiEnvelope<unknown>>(
          `/questions/${questionId}/ratings/${userId}/review-error`,
          { is_comfirmed: confirmed },
        ),
      ),
    onSuccess: async (_data, { userId }) => {
      setReviewed((ids) => [...ids, userId]);
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["academic", "ratings", questionId],
        }),
        client.invalidateQueries({ queryKey: ["profile", "me"] }),
      ]);
    },
  });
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

  return (
    <section className="question-insights" aria-label="Đánh giá và thảo luận câu hỏi">
      <header className="question-insights-header">
        <h3>Đánh giá câu hỏi</h3>
        <QuestionReport questionId={questionId} />
      </header>
      {stats.isPending ? (
        <Loading label="Đang tải thống kê…" />
      ) : stats.error ? (
        <QueryError error={stats.error} retry={() => void stats.refetch()} />
      ) : (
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
                rows={3}
                placeholder="Bạn nghĩ gì về câu hỏi này?"
                maxLength={500}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                disabled={mutation.isPending}
              />
            </label>
            <button
              className="button button-primary"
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
                  {reviewer &&
                    item.is_error &&
                    validId(item.user_id) &&
                    !reviewed.includes(item.user_id) && (
                      <div className="invite-actions">
                        <button
                          className="button button-secondary"
                          disabled={reviewError.isPending}
                          onClick={() =>
                            reviewError.mutate({
                              userId: item.user_id!,
                              confirmed: true,
                            })
                          }
                        >
                          Xác nhận có lỗi
                        </button>
                        <button
                          className="button button-secondary"
                          disabled={reviewError.isPending}
                          onClick={() =>
                            reviewError.mutate({
                              userId: item.user_id!,
                              confirmed: false,
                            })
                          }
                        >
                          Bác báo lỗi
                        </button>
                      </div>
                    )}
                </div>
              </article>
            );
          })}
          {reviewError.isError && (
            <ErrorNotice message={errorMessage(reviewError.error)} />
          )}
          {reviewError.isSuccess && (
            <p role="status">Đã ghi nhận kết quả xem xét báo lỗi.</p>
          )}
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
          {visitedDiscussion && <CommentSection postId={questionId} targetType="QUESTION" />}
        </div>
      )}
    </section>
  );
}
