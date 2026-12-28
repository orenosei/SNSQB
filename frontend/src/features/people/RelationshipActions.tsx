import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { Ban, Check, UserPlus } from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { errorMessage } from "../../lib/api";
import { useProfile } from "../profile/api";
import type { ProfileResponse } from "../social/types";
import {
  useRelationship,
  sendFriendRequest,
  unfriend,
  follow,
  unfollow,
  block,
  unblock,
  refreshPeople,
} from "./api";

const confirmations = {
  block: { title: "Chặn người dùng?", description: "Thao tác này tự động hủy kết bạn và theo dõi hai chiều. Hai người có thể không còn xem được nội dung của nhau.", confirmLabel: "Chặn người dùng" },
  unblock: { title: "Bỏ chặn người dùng?", description: "Quan hệ bạn bè và theo dõi cũ sẽ không tự khôi phục.", confirmLabel: "Bỏ chặn" },
  unfriend: { title: "Hủy kết bạn?", description: "Hai người sẽ không còn là bạn bè. Các bài viết chỉ dành cho bạn bè có thể không còn xem được.", confirmLabel: "Hủy kết bạn" },
  unfollow: { title: "Bỏ theo dõi người dùng?", description: "Bạn sẽ ngừng theo dõi hoạt động của người này. Bạn có thể theo dõi lại từ trang cá nhân của họ.", confirmLabel: "Bỏ theo dõi" },
} as const;

export function RelationshipActions({
  userId,
  profile,
}: {
  userId: number;
  profile?: ProfileResponse;
}) {
  const me = useProfile();
  const query = useRelationship(userId);
  const client = useQueryClient();
  const [confirmation, setConfirmation] = useState<
    keyof typeof confirmations
  >();
  const relation = query.data?.relationship_with_me;
  const mutation = useMutation({
    mutationFn: async (
      action:
        | "request"
        | "unfriend"
        | "follow"
        | "unfollow"
        | "block"
        | "unblock",
    ) => {
      const actions = {
        request: sendFriendRequest,
        unfriend,
        follow,
        unfollow,
        block,
        unblock,
      };
      await actions[action](userId);
      return action;
    },
    onSuccess: async (action) => {
      setConfirmation(undefined);
      await refreshPeople(client, action === "block" || action === "unblock");
    },
  });
  if (me.data?.user_id === userId)
    return (
      <Link to="/me" className="button button-secondary">
        Hồ sơ của bạn
      </Link>
    );
  if (query.isPending)
    return (
      <p className="muted" role="status">
        Đang tải trạng thái quan hệ…
      </p>
    );
  if (query.isError)
    return (
      <QueryError error={query.error} retry={() => void query.refetch()} />
    );
  if (!relation || relation.blocked === undefined)
    return (
      <p className="notice">
        Chưa thể kiểm tra trạng thái kết nối. Hãy tải lại trang.
      </p>
    );
  const sameRole =
    me.data?.role === profile?.role &&
    (me.data?.role === "STUDENT" || me.data?.role === "LECTURER");
  const pending = mutation.isPending || query.isFetching;
  return (
    <div className="relationship-panel">
      <div className="relationship-actions">
        {relation.blocked ? (
          <>
            <span className="relationship-status">
              <Ban size={16} />
              Bạn đang chặn người này
            </span>
            <button
              className="button button-secondary"
              disabled={pending}
              onClick={() => {
                mutation.reset();
                setConfirmation("unblock");
              }}
            >
              Bỏ chặn
            </button>
          </>
        ) : (
          <>
            {relation.friend === true ? (
              <button
                className="button button-secondary"
                disabled={pending}
                onClick={() => {
                  mutation.reset();
                  setConfirmation("unfriend");
                }}
              >
                <Check size={16} />
                Hủy kết bạn
              </button>
            ) : relation.friend_request_status === "PENDING" ? (
              <>
                <span className="relationship-status">Lời mời đang chờ</span>
                <Link
                  to="/friends?tab=received"
                  className="button button-secondary"
                >
                  Xem lời mời
                </Link>
              </>
            ) : relation.friend === false &&
              relation.friend_request_status !== undefined ? (
              <button
                className="button button-primary"
                disabled={pending || !sameRole}
                title={
                  sameRole
                    ? "Gửi lời mời kết bạn"
                    : "Chỉ có thể kết bạn với người cùng vai trò đào tạo"
                }
                onClick={() => mutation.mutate("request")}
              >
                <UserPlus size={16} />
                Kết bạn
              </button>
            ) : (
              <span className="muted text-sm">Chưa rõ trạng thái kết bạn</span>
            )}
            <button
              className="button button-secondary"
              disabled={pending || relation.following === undefined}
              onClick={() => {
                if (relation.following) {
                  mutation.reset();
                  setConfirmation("unfollow");
                } else mutation.mutate("follow");
              }}
            >
              {relation.following ? "Bỏ theo dõi" : "Theo dõi"}
            </button>
            <button
              className="button button-secondary"
              disabled={pending}
              onClick={() => {
                mutation.reset();
                setConfirmation("block");
              }}
            >
              <Ban size={15} />
              Chặn
            </button>
          </>
        )}
      </div>
      {mutation.isError && !confirmation && (
        <ErrorNotice message={errorMessage(mutation.error)} />
      )}
      {confirmation && (
        <ConfirmDialog
          {...confirmations[confirmation]}
          tone={confirmation === "block" || confirmation === "unfriend" ? "danger" : "warning"}
          pending={mutation.isPending}
          error={mutation.isError ? errorMessage(mutation.error) : undefined}
          onClose={() => setConfirmation(undefined)}
          onConfirm={() => mutation.mutate(confirmation)}
        />
      )}
    </div>
  );
}
