import { useState, type ReactNode } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, MoreHorizontal, Search, ShieldOff, UserMinus, Users } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage, isAccessDenied } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import { createDirectConversation } from "../chat/api";
import {
  acceptFriendRequest, declineFriendRequest, follow, refreshPeople, unblock, unfriend,
  unfollow, usePeople, withdrawFriendRequest, type PeopleKind, type PersonEntry,
} from "./api";
import { UserCard } from "./UserCard";
import "../../styles/connections.css";

const empty: Record<PeopleKind, string> = {
  friends: "Bạn chưa có bạn bè.",
  received: "Không có lời mời kết bạn.",
  sent: "Không có lời mời đã gửi.",
  following: "Bạn chưa theo dõi ai.",
  followers: "Bạn chưa có người theo dõi.",
  blocked: "Bạn chưa chặn người dùng nào.",
};

const confirmations = {
  received: { action: "decline", title: "Từ chối lời mời?", description: "Lời mời này sẽ được gỡ khỏi danh sách chờ của bạn.", label: "Từ chối" },
  sent: { action: "withdraw", title: "Rút lời mời kết bạn?", description: "Người nhận sẽ không còn thấy lời mời này.", label: "Rút lời mời" },
  friends: { action: "unfriend", title: "Hủy kết bạn?", description: "Hai người sẽ không còn là bạn bè. Bài viết dành riêng cho bạn bè có thể không còn xem được.", label: "Hủy kết bạn" },
  following: { action: "unfollow", title: "Bỏ theo dõi người dùng?", description: "Bạn có thể theo dõi lại từ hồ sơ của họ.", label: "Bỏ theo dõi" },
  blocked: { action: "unblock", title: "Bỏ chặn người dùng?", description: "Quan hệ bạn bè và theo dõi trước đó sẽ không tự khôi phục.", label: "Bỏ chặn" },
} as const;

const actions = {
  accept: acceptFriendRequest, decline: declineFriendRequest, withdraw: withdrawFriendRequest,
  unfriend, unblock, follow, unfollow,
};

function ConnectionMenu({ label, children }: { label: string; children: ReactNode }) {
  return <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild>
      <button type="button" className="x-icon-btn" aria-label={label} title={label}><MoreHorizontal size={20} aria-hidden="true" /></button>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content className="home-feed-menu connections-menu" align="end" sideOffset={5} collisionPadding={8}>{children}</DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>;
}

function ConnectionRow({ entry, kind, backTo }: { entry: PersonEntry; kind: PeopleKind; backTo: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const id = entry.person.user_id;
  const mutation = useMutation({
    mutationFn: (action: keyof typeof actions) => actions[action](id!),
    onSuccess: async (_value, action) => {
      setConfirm(false);
      await refreshPeople(client, action === "unblock");
    },
  });
  const chat = useMutation({
    mutationFn: createDirectConversation,
    onSuccess: async value => {
      await client.invalidateQueries({ queryKey: ["conversations"] });
      if (validId(value.conversation_id)) navigate(`/chat?id=${value.conversation_id}`);
    },
  });
  const disabled = mutation.isPending || chat.isPending || !validId(id);
  const confirmation = kind in confirmations ? confirmations[kind as keyof typeof confirmations] : undefined;
  const pending = entry.status === "PENDING";

  function askConfirmation() {
    mutation.reset();
    setConfirm(true);
  }

  return <div className="connection-entry">
    <UserCard person={entry.person} backTo={backTo}
      subtitle={entry.subtitle || (entry.createdAt ? formatTime(entry.createdAt) : undefined)}
      description={entry.mutualFriends ? `${entry.mutualFriends} bạn chung` : undefined}>
      {kind === "friends" && validId(id) && <>
        <button type="button" className="button button-secondary" disabled={disabled} onClick={() => chat.mutate(id)}>
          <MessageCircle size={16} aria-hidden="true" /> Nhắn tin
        </button>
        <ConnectionMenu label={`Tùy chọn: ${entry.person.full_name || "Thành viên"}`}>
          <DropdownMenu.Item className="home-feed-menu-item home-post-delete" disabled={disabled} onSelect={askConfirmation}>
            <UserMinus size={16} aria-hidden="true" /> Hủy kết bạn
          </DropdownMenu.Item>
        </ConnectionMenu>
      </>}
      {kind === "received" && pending && <>
        <button type="button" className="button button-primary" disabled={disabled} onClick={() => mutation.mutate("accept")}>Chấp nhận</button>
        <button type="button" className="button button-secondary" disabled={disabled} onClick={askConfirmation}>Từ chối</button>
      </>}
      {kind === "sent" && (pending
        ? <button type="button" className="button button-secondary" disabled={disabled} onClick={askConfirmation}>Rút lời mời</button>
        : <span className="x-post-meta">{entry.status === "ACCEPTED" ? "Đã kết bạn" : entry.status === "DECLINED" ? "Đã bị từ chối" : "Chưa rõ trạng thái"}</span>)}
      {kind === "following" && <button type="button" className="button button-secondary" disabled={disabled} onClick={askConfirmation}>Bỏ theo dõi</button>}
      {kind === "followers" && entry.followingBack !== undefined &&
        <button type="button" className="button button-secondary" disabled={disabled || entry.followingBack}
          onClick={() => mutation.mutate("follow")}>{entry.followingBack ? "Đang theo dõi" : "Theo dõi lại"}</button>}
      {kind === "blocked" && <button type="button" className="button button-secondary" disabled={disabled} onClick={askConfirmation}>Bỏ chặn</button>}
    </UserCard>
    {((mutation.isError && !confirm) || chat.isError) && <ErrorNotice message={errorMessage(mutation.error || chat.error)} />}
    {confirm && confirmation && <ConfirmDialog title={confirmation.title} description={confirmation.description}
      confirmLabel={confirmation.label} tone={kind === "blocked" ? "warning" : "danger"}
      pending={mutation.isPending} error={mutation.isError ? errorMessage(mutation.error) : undefined}
      onConfirm={() => mutation.mutate(confirmation.action)} onClose={() => setConfirm(false)} />}
  </div>;
}

export function PeoplePage() {
  const [params, setParams] = useSearchParams();
  const key = params.get("tab");
  const kind: PeopleKind = key && Object.hasOwn(empty, key) ? key as PeopleKind : "friends";
  const group = kind === "received" || kind === "sent" ? "received" : kind === "following" || kind === "followers" ? "following" : kind;
  const query = usePeople(kind);
  const received = usePeople("received", group !== "blocked");
  const pending = received.isSuccess ? received.data.pages[0]?.pendingCount : undefined;
  const seen = new Set<number>();
  const entries = isAccessDenied(query.error) ? [] : (query.data?.pages.flatMap(page => page.items ?? []) ?? []).filter(({ person }) => {
    if (!validId(person.user_id) || seen.has(person.user_id)) return false;
    seen.add(person.user_id);
    return true;
  });

  function select(next: string) {
    setParams(previous => {
      const result = new URLSearchParams(previous);
      result.set("tab", next);
      return result;
    });
  }

  return <div className="x-feed-page connections-page">
    <StickyHeader title={kind === "blocked" ? "Đã chặn" : "Kết nối"} backTo={kind === "blocked" ? "/friends" : undefined}
      rightAction={kind !== "blocked" && <>
        <Link className="button button-primary" to="/search?type=USER"><Search size={16} aria-hidden="true" /> Tìm bạn</Link>
        <ConnectionMenu label="Quản lý kết nối">
          <DropdownMenu.Item asChild className="home-feed-menu-item">
            <Link to="/friends?tab=blocked"><ShieldOff size={16} aria-hidden="true" /> Đã chặn</Link>
          </DropdownMenu.Item>
        </ConnectionMenu>
      </>}>
      {kind !== "blocked" && <TabBar activeId={group} onChange={select} ariaLabel="Nhóm kết nối"
        tabs={[{ id: "friends", label: "Bạn bè" }, { id: "received", label: "Lời mời", badge: pending }, { id: "following", label: "Theo dõi" }]} />}
    </StickyHeader>

    {(group === "received" || group === "following") && <div className="connections-subnav">
      <TabBar variant="segmented" activeId={kind} onChange={select}
        ariaLabel={group === "received" ? "Loại lời mời" : "Danh sách theo dõi"}
        tabs={group === "received" ? [{ id: "received", label: "Đã nhận" }, { id: "sent", label: "Đã gửi" }]
          : [{ id: "following", label: "Đang theo dõi" }, { id: "followers", label: "Người theo dõi" }]} />
    </div>}

    {query.isPending ? <div className="connections-skeleton" role="status" aria-label="Đang tải danh sách">
      {[0, 1, 2].map(index => <div key={index} aria-hidden="true"><i /><span /><span /></div>)}
    </div> : <>
      {!entries.length && !query.isError && <div className="connections-empty">
        {kind === "blocked" ? <ShieldOff size={23} aria-hidden="true" /> : <Users size={23} aria-hidden="true" />}
        <h2>{empty[kind]}</h2>
      </div>}
      <div className="x-user-list">
        {entries.map(entry => <ConnectionRow key={`${kind}-${entry.person.user_id}`} entry={entry} kind={kind}
          backTo={params.size ? `/friends?${params}` : "/friends"} />)}
      </div>
      {query.isError && <QueryError error={query.error} retry={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())} />}
      <LoadMore hasNext={!!query.hasNextPage && !query.isError} pending={query.isFetchingNextPage} load={() => void query.fetchNextPage()} />
    </>}
  </div>;
}
