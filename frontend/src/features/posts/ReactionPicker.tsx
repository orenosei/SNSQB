import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, SmilePlus, Sparkles, ThumbsUp } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ErrorNotice } from "../../components/Feedback";
import { errorMessage } from "../../lib/api";
import type { ReactRequest, ReactResponseDto } from "../social/types";
import { reactToPost, refreshPosts } from "./api";

const reactions = [
  { type: "LIKE", label: "Thích", icon: ThumbsUp, cls: "x-action-like" },
  { type: "LOVE", label: "Yêu thích", icon: Heart, cls: "x-action-love" },
  { type: "WOW", label: "Wow", icon: Sparkles, cls: "x-action-wow" },
] as const;

export function ReactionPicker({
  postId,
  count,
  reacted,
  currentReaction,
}: {
  postId: number;
  count?: number;
  reacted?: boolean;
  currentReaction?: ReactRequest["reaction_type"] | null;
}) {
  const [openMode, setOpenMode] = useState<"hover" | "press" | null>(null);
  const [lastReaction, setLastReaction] = useState<{
    postId: number;
    result: ReactResponseDto;
  }>();
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionsId = useId();
  const countId = useId();
  const isOpen = openMode !== null;
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (reaction_type: ReactRequest["reaction_type"]) =>
      reactToPost({ target_type: "POST", target_id: postId, reaction_type }),
    onSuccess: async (result) => {
      setLastReaction({ postId, result });
      await refreshPosts(client);
    },
  });
  const result = lastReaction?.postId === postId ? lastReaction.result : undefined;
  // Some list DTOs only carry reacted_by_me, while post detail carries my_reaction.
  const matchesServer = result &&
    (count === undefined || result.total_count === count) &&
    (reacted === undefined || Boolean(result.my_reaction) === reacted) &&
    (currentReaction === undefined || (result.my_reaction ?? null) === currentReaction);
  const recent = mutation.isPending || matchesServer || count === undefined ? result : undefined;
  const selectedReaction = reactions.find(({ type }) =>
    type === (recent ? recent.my_reaction : currentReaction),
  );
  const alreadyReacted = recent ? !!recent.my_reaction : Boolean(currentReaction ?? reacted);
  const totalCount = recent?.total_count ?? count;
  const TriggerIcon = selectedReaction?.icon ?? SmilePlus;
  const triggerLabel = selectedReaction?.label ?? (alreadyReacted ? "Đã bày tỏ" : "Cảm xúc");

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsidePress(event: PointerEvent) {
      if (!pickerRef.current?.contains(event.target as Node)) setOpenMode(null);
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (pickerRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus();
      }
      setOpenMode(null);
    }

    document.addEventListener("pointerdown", handleOutsidePress);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePress);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <div className="x-reaction-control">
      <div
        ref={pickerRef}
        className="x-reaction-picker"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && !mutation.isPending) {
            setOpenMode((mode) => mode ?? "hover");
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") {
            setOpenMode((mode) => (mode === "hover" ? null : mode));
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpenMode(null);
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          className={`x-action-btn x-reaction-trigger ${selectedReaction?.cls ?? "x-action-like"} ${alreadyReacted ? "x-action-selected" : ""}`}
          aria-label={triggerLabel}
          aria-expanded={isOpen}
          aria-controls={optionsId}
          aria-describedby={totalCount === undefined ? undefined : countId}
          aria-disabled={mutation.isPending}
          onClick={() => {
            if (!mutation.isPending) {
              setOpenMode((mode) => (mode === "press" ? null : "press"));
            }
          }}
        >
          <TriggerIcon size={17} aria-hidden="true" />
          {totalCount !== undefined && (
            <>
              <span className="x-reaction-count" aria-hidden="true">
                {totalCount}
              </span>
              <span id={countId} className="sr-only">
                Tổng số cảm xúc {totalCount}
              </span>
            </>
          )}
        </button>
        <div className="x-reaction-flyout" id={optionsId} hidden={!isOpen}>
          <div
            className="x-reaction-options"
            role="group"
            aria-label="Chọn cảm xúc"
            onFocus={() => setOpenMode("press")}
          >
            {reactions.map(({ type, label, icon: Icon, cls }) => {
              const selected = selectedReaction?.type === type;
              const typeCount = recent?.reaction_counts?.[type];
              return (
                <button
                  key={type}
                  type="button"
                  className={`x-action-btn x-reaction-option ${cls} ${selected ? "x-action-selected" : ""}`}
                  aria-label={label}
                  aria-description={typeCount === undefined ? undefined : `${typeCount} lượt`}
                  aria-pressed={selected}
                  disabled={mutation.isPending}
                  onClick={() => {
                    triggerRef.current?.focus();
                    setOpenMode(null);
                    mutation.mutate(type);
                  }}
                >
                  <Icon size={21} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {mutation.isError && (
        <ErrorNotice message={errorMessage(mutation.error)} />
      )}
    </div>
  );
}
