import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ThumbsUp } from "lucide-react";
import { useId, useState } from "react";
import { ErrorNotice } from "../../components/Feedback";
import { errorMessage } from "../../lib/api";
import type { ReactRequest, ReactResponseDto } from "../social/types";
import { reactToPost, refreshPosts } from "./api";

export function LikeButton({ postId, count, reacted, currentReaction }: {
  postId: number;
  count?: number;
  reacted?: boolean;
  currentReaction?: ReactRequest["reaction_type"] | null;
}) {
  const [lastReaction, setLastReaction] = useState<{ postId: number; result: ReactResponseDto }>();
  const countId = useId();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => reactToPost({ target_type: "POST", target_id: postId, reaction_type: "LIKE" }),
    onSuccess: async result => {
      setLastReaction({ postId, result });
      await refreshPosts(client);
    },
  });
  const result = lastReaction?.postId === postId ? lastReaction.result : undefined;
  const matchesServer = result &&
    (count === undefined || result.total_count === count) &&
    (reacted === undefined || Boolean(result.my_reaction) === reacted) &&
    (currentReaction === undefined || (result.my_reaction ?? null) === currentReaction);
  const recent = mutation.isPending || matchesServer || count === undefined ? result : undefined;
  // Older list responses only expose whether the viewer reacted.
  const liked = recent ? recent.my_reaction === "LIKE"
    : currentReaction === undefined ? Boolean(reacted) : currentReaction === "LIKE";
  const totalCount = recent?.total_count ?? count;

  return (
    <div className="x-reaction-control">
      <button type="button"
        className={`x-action-btn x-reaction-trigger x-action-like${liked ? " x-action-selected" : ""}`}
        aria-label="Thích"
        title={liked ? "Bỏ thích" : "Thích"}
        aria-pressed={liked}
        aria-describedby={totalCount === undefined ? undefined : countId}
        aria-disabled={mutation.isPending}
        onClick={() => { if (!mutation.isPending) mutation.mutate(); }}>
        <ThumbsUp size={17} aria-hidden="true" fill={liked ? "currentColor" : "none"} />
        {totalCount !== undefined && <>
          <span className="x-reaction-count" aria-hidden="true">{totalCount}</span>
          <span id={countId} className="sr-only">Tổng lượt tương tác {totalCount}</span>
        </>}
      </button>
      {mutation.isError && <ErrorNotice message={errorMessage(mutation.error)} />}
    </div>
  );
}
