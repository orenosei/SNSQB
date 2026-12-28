import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage } from "../../lib/api";
import { validId } from "../../lib/cursor";
import {
  acceptFriendRequest,
  declineFriendRequest,
  refreshPeople,
  unblock,
  unfriend,
  usePeople,
  withdrawFriendRequest,
  type PeopleKind,
  type PersonEntry,
} from "./api";
import { UserCard } from "./UserCard";

const tabs: { key: PeopleKind; label: string }[] = [
  { key: "friends", label: "Bạn bè" },
  { key: "received", label: "Lời mời" },
  { key: "sent", label: "Đã gửi" },
  { key: "following", label: "Đang theo dõi" },
  { key: "followers", label: "Người theo dõi" },
  { key: "blocked", label: "Đã chặn" },
];
const confirmations = {
  received: { action: "decline", title: "Từ chối lời mời?", description: "Lời mời này sẽ bị gỡ khỏi danh sách chờ của bạn.", confirmLabel: "Từ chối" },
  sent: { action: "withdraw", title: "Rút lời mời kết bạn?", description: "Người nhận sẽ không còn thấy lời mời này trong danh sách chờ.", confirmLabel: "Rút lời mời" },
  friends: { action: "unfriend", title: "Hủy kết bạn?", description: "Hai người sẽ không còn là bạn bè. Các bài viết chỉ dành cho bạn bè có thể không còn xem được.", confirmLabel: "Hủy kết bạn" },
  blocked: { action: "unblock", title: "Bỏ chặn người dùng?", description: "Quan hệ bạn bè và theo dõi trước đó sẽ không tự khôi phục.", confirmLabel: "Bỏ chặn" },
} as const;

function FriendRequestCard({
  entry,
  kind,
}: {
  entry: PersonEntry;
  kind: PeopleKind;
}) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const mutation = useMutation({
    mutationFn: async (
      action: "accept" | "decline" | "withdraw" | "unfriend" | "unblock",
    ) => {
      const actions = {
        accept: acceptFriendRequest,
        decline: declineFriendRequest,
        withdraw: withdrawFriendRequest,
        unfriend,
        unblock,
      };
      await actions[action](entry.person.user_id!);
      return action;
    },
    onSuccess: async (action) => {
      setConfirm(false);
      await refreshPeople(client, action === "unblock");
    },
  });
  const disabled = mutation.isPending || !validId(entry.person.user_id);
  const confirmation = kind in confirmations ? confirmations[kind as keyof typeof confirmations] : undefined;

  function askConfirmation() {
    mutation.reset();
    setConfirm(true);
  }

  return (
    <UserCard person={entry.person} subtitle={entry.subtitle}>
      {kind === "received" && entry.status === "PENDING" && (
        <>
          <button
            type="button"
            className="button button-primary"
            disabled={disabled}
            onClick={() => mutation.mutate("accept")}
          >
            Chấp nhận
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={disabled}
            onClick={askConfirmation}
          >
            Từ chối
          </button>
        </>
      )}
      {kind === "sent" && (
        <span className="x-post-meta">
          {entry.status === "PENDING"
            ? "Đang chờ phản hồi"
            : entry.status === "ACCEPTED"
              ? "Đã kết bạn"
              : entry.status === "DECLINED"
                ? "Đã bị từ chối"
                : "Chưa rõ trạng thái"}
        </span>
      )}
      {kind === "sent" && entry.status === "PENDING" && (
        <button
          type="button"
          className="button button-secondary"
          disabled={disabled}
          onClick={askConfirmation}
        >
          Rút lời mời
        </button>
      )}
      {kind === "friends" && (
        <button
          type="button"
          className="button button-secondary"
          disabled={disabled}
          onClick={askConfirmation}
        >
          Hủy kết bạn
        </button>
      )}
      {kind === "blocked" && (
        <button
          type="button"
          className="button button-secondary"
          disabled={disabled}
          onClick={askConfirmation}
        >
          Bỏ chặn
        </button>
      )}
      {mutation.isError && !confirm && (
        <ErrorNotice message={errorMessage(mutation.error)} />
      )}
      {confirm && confirmation && (
        <ConfirmDialog
          title={confirmation.title}
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          tone={kind === "blocked" ? "warning" : "danger"}
          pending={mutation.isPending}
          error={mutation.isError ? errorMessage(mutation.error) : undefined}
          onConfirm={() => mutation.mutate(confirmation.action)}
          onClose={() => setConfirm(false)}
        />
      )}
    </UserCard>
  );
}

export function PeoplePage() {
  const [params, setParams] = useSearchParams();
  const kind =
    tabs.find((tab) => tab.key === params.get("tab"))?.key || "friends";
  const query = usePeople(kind);
  const entries = query.data?.pages.flatMap((page) => page.items || []) || [];

  return (
    <div className="x-feed-page">
      <StickyHeader
        title="Kết nối của bạn"
        rightAction={
          <Link className="button button-secondary" to="/search">
            <Search size={16} />
            <span>Tìm bạn</span>
          </Link>
        }
      >
        <TabBar
          tabs={tabs.map((t) => ({ id: t.key, label: t.label }))}
          activeId={kind}
          onChange={(next) => setParams({ tab: next })}
          ariaLabel="Danh sách quan hệ"
        />
      </StickyHeader>

      {query.isPending ? (
        <Loading label="Đang tải danh sách…" />
      ) : (
        <>
          {entries.length === 0 && !query.isError && (
            <EmptyState title="Danh sách đang trống" />
          )}
          <div className="x-user-list">
            {entries.map((entry, index) => (
              <FriendRequestCard
                key={entry.person.user_id || index}
                entry={entry}
                kind={kind}
              />
            ))}
          </div>
          {query.isError && (
            <QueryError
              error={query.error}
              retry={() =>
                void (query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch())
              }
            />
          )}
          <LoadMore
            hasNext={!!query.hasNextPage}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </>
      )}
    </div>
  );
}
