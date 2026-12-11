import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Sparkles, ThumbsUp } from "lucide-react";
import { ErrorNotice } from "../../components/Feedback";
import { errorMessage } from "../../lib/api";
import { reactToPost } from "./api";

const reactions = [
  { type: "LIKE", label: "Thích", icon: ThumbsUp, cls: "x-action-like" },
  { type: "LOVE", label: "Yêu thích", icon: Heart, cls: "x-action-love" },
  { type: "WOW", label: "Wow", icon: Sparkles, cls: "x-action-wow" },
] as const;

export function ReactionPicker({
  postId,
  count,
  reacted,
}: {
  postId: number;
  count?: number;
  reacted?: boolean;
}) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (reaction_type: "LIKE" | "LOVE" | "WOW") =>
      reactToPost({ target_type: "POST", target_id: postId, reaction_type }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["posts"] }),
        client.invalidateQueries({ queryKey: ["search"] }),
        client.invalidateQueries({ queryKey: ["video-posts"] }),
      ]);
    },
  });
  const result = mutation.data;
  const knownReaction = result?.my_reaction;
  const alreadyReacted = result ? !!knownReaction : reacted;
  const totalCount = result?.total_count ?? count;

  return (
    <div className="x-action-group" role="group" aria-label="Cảm xúc bài viết">
      {reactions.map(({ type, label, icon: Icon, cls }) => {
        const selected = knownReaction === type;
        const typeCount = result?.reaction_counts?.[type];
        return (
          <button
            key={type}
            type="button"
            className={`x-action-btn ${cls} ${selected ? "x-action-selected" : ""}`}
            disabled={mutation.isPending}
            aria-pressed={selected}
            onClick={() => mutation.mutate(type)}
            title={selected ? `Bấm lại để gỡ ${label.toLowerCase()}` : label}
            aria-label={label}
          >
            <Icon size={17} />
            {typeCount !== undefined ? (
              <span>{typeCount}</span>
            ) : type === "LIKE" && totalCount !== undefined ? (
              <span>{totalCount}</span>
            ) : null}
          </button>
        );
      })}
      {alreadyReacted && !knownReaction && (
        <span className="x-post-meta" aria-label="Đã bày tỏ cảm xúc">
          · Đã thích
        </span>
      )}
      {mutation.isError && (
        <ErrorNotice message={errorMessage(mutation.error)} />
      )}
    </div>
  );
}
