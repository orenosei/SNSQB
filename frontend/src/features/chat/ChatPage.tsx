import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Mail,
  MessageCircle,
  PenSquare,
  Send,
  Settings2,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog, useConfirmAction } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, nextCursor, validId } from "../../lib/cursor";
import { getSession } from "../auth/session";
import { uploadMedia } from "../media/api";
import { useProfile } from "../profile/api";
import { useSearch } from "../search/api";
import {
  createDirectConversation,
  deleteMessage,
  getChatPresence,
  getConversations,
  getMessages,
  nextConversationCursor,
  uniqueConversations,
  type Conversation,
  type MessageDeleteScope,
  type MessageList,
} from "./api";
import { useChatConnection } from "./ChatConnection";
import { CreateChatGroup, ManageChatGroup } from "./GroupEditor";
import { GroupInvitations } from "./GroupInvitations";
import { HiddenChats, hiddenKey } from "./HiddenChats";

type PendingSends = Record<number, { content: string; knownIds: number[]; mediaUrls: string[] }>;
type ChatAttachment = { file: File; url?: string };
type DeleteTarget = { id: number; conversationId: number; scope: MessageDeleteScope };

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function messageDayKey(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function formatDayLabel(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const nowKey = messageDayKey(new Date().toISOString());
  const msgKey = messageDayKey(value);
  if (msgKey === nowKey) return "Hôm nay";
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  if (msgKey === messageDayKey(yesterday)) return "Hôm qua";
  const sameYear = nowKey.slice(0, 4) === msgKey.slice(0, 4);
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function formatClock(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function formatListTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const nowKey = messageDayKey(new Date().toISOString());
  const msgKey = messageDayKey(value);
  if (msgKey === nowKey) return formatClock(value);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  if (msgKey === messageDayKey(yesterday)) return "Hôm qua";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function sameMessageGroup(a?: MessageList["messages"] extends (infer U)[] | undefined ? U : never, b?: MessageList["messages"] extends (infer U)[] | undefined ? U : never) {
  if (!a || !b) return false;
  if (a.message_type === "SYSTEM" || b.message_type === "SYSTEM") return false;
  if (!validId(a.sender_id) || a.sender_id !== b.sender_id) return false;
  if (messageDayKey(a.created_at) !== messageDayKey(b.created_at)) return false;
  const ta = Date.parse(a.created_at || "");
  const tb = Date.parse(b.created_at || "");
  if (Number.isNaN(ta) || Number.isNaN(tb)) return false;
  return Math.abs(tb - ta) <= GROUP_WINDOW_MS;
}

export function ChatPage() {
  const client = useQueryClient();
  const sessionRevision = useRef(getSession().revision);
  const [params, setParams] = useSearchParams();
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const [hiddenExpiry, setHiddenExpiry] = useState(0);
  const [hiddenThread, setHiddenThread] = useState<Conversation>();
  const [groupDialog, setGroupDialog] = useState<"create" | "manage">();
  const [attachments, setAttachments] = useState<Record<number, ChatAttachment>>({});
  const messagePane = useRef<HTMLDivElement>(null);
  const scrollThread = useRef<number | undefined>(undefined);
  const atBottom = useRef(true);
  const historyAnchor = useRef<{ id: number; height: number; top: number } | undefined>(undefined);
  const [confirmedRead, setConfirmedRead] = useState<{ id: number; messageId: number }>();
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>();
  const [visibilityTarget, setVisibilityTarget] = useState<{ id: number; hide: boolean }>();
  const removeAttachment = useConfirmAction();
  const lastReadSent = useRef(new Map<number, number>());
  const lastTyping = useRef(0);
  const typingIdle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [uploadingChat, setUploadingChat] = useState(false);
  const [activeError, setActiveError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const hiddenId = hiddenThread?.conversation_id;
  const showingHidden = hiddenExpiry > Date.now() && validId(hiddenId);
  const activeId = showingHidden ? hiddenId : Number(params.get("id"));
  const attachment = attachments[activeId];

  function clearAttachment(id: number) {
    setAttachments((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }
  const activeConversation = useRef(activeId);
  const privateIds = useRef(new Set<number>());

  useEffect(() => {
    activeConversation.current = activeId;
    if (showingHidden) privateIds.current.add(activeId);
    return () => {
      activeConversation.current = 0;
    };
  }, [activeId, showingHidden]);

  useEffect(() => {
    if (!hiddenExpiry) return;
    const timer = setTimeout(
      () => {
        setHiddenExpiry(0);
        setHiddenThread(undefined);
        setGroupDialog(undefined);
        if (hiddenId) clearAttachment(hiddenId);
        client.removeQueries({ queryKey: hiddenKey });
        if (hiddenId)
          client.removeQueries({ queryKey: ["chat-messages", hiddenId] });
      },
      Math.max(0, hiddenExpiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [client, hiddenExpiry, hiddenId]);

  const visibility = useMutation({
    mutationFn: async ({ id, hide }: { id: number; hide: boolean }) =>
      unwrap(
        await api.patch<ApiEnvelope<unknown>>(
          `/conversations/${id}/${hide ? "hide" : "unhide"}`,
        ),
      ),
    onSuccess: async (_data, { id, hide }) => {
      setVisibilityTarget(undefined);
      if (hide) privateIds.current.add(id);
      client.removeQueries({ queryKey: ["chat-messages", id] });
      setHiddenThread(undefined);
      setParams(hide ? {} : { id: String(id) });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["conversations"] }),
        client.invalidateQueries({ queryKey: hiddenKey }),
      ]);
    },
  });

  const [invitationsOpen, setInvitationsOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<number, string>>(
    () => client.getQueryData(["chat-drafts"]) || {},
  );
  const draft = drafts[activeId] || "";
  const setDraft = (value: string) =>
    setDrafts((current) => ({ ...current, [activeId]: value }));

  const { connection, connected } = useChatConnection();
  const [typing, setTyping] = useState(false);
  const [sendErrors, setSendErrors] = useState<Record<number, string>>({});
  const sendError = sendErrors[activeId] || "";
  const [sent, setSent] = useState<PendingSends>(
    () => client.getQueryData(["chat-pending"]) || {},
  );
  const pendingSends = useRef(new Set(Object.keys(sent).map(Number)));
  const [editPending, setEditPending] = useState<number>();
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const profile = useProfile();
  const searchResults = useSearch(finding ? search : "", "USER");

  const conversations = useInfiniteQuery({
    queryKey: ["conversations"],
    initialPageParam: undefined as string | number | undefined,
    queryFn: ({ pageParam, signal }) => getConversations(pageParam, signal),
    getNextPageParam: nextConversationCursor,
  });

  const messages = useInfiniteQuery({
    queryKey: ["chat-messages", activeId, ...(showingHidden ? ["hidden"] : [])],
    gcTime: showingHidden ? 0 : undefined,
    enabled: validId(activeId),
    refetchOnMount: "always",
    initialPageParam: undefined as number | undefined,
    refetchOnWindowFocus: true,
    refetchInterval: ({ state }: { state: { error: unknown } }) => {
      const error = state.error;
      return isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0)
        ? false : 30000;
    },
    queryFn: ({ pageParam, signal }) => getMessages(activeId, pageParam, signal),
    getNextPageParam: (last, _pages, cursor, used) => {
      const next = nextCursor(last, cursor);
      return used.includes(next) ? undefined : next;
    },
  });

  useEffect(() => {
    if (getSession().revision !== sessionRevision.current) return;
    client.setQueryData(
      ["chat-drafts"],
      Object.fromEntries(
        Object.entries(drafts).filter(
          ([id]) => !privateIds.current.has(Number(id)),
        ),
      ),
    );
    client.setQueryData(
      ["chat-pending"],
      Object.fromEntries(
        Object.entries(sent).filter(
          ([id]) => !privateIds.current.has(Number(id)),
        ),
      ),
    );
  }, [client, drafts, sent]);

  const entries = uniqueConversations(conversations.data?.pages);
  const firstPage = messages.data?.pages[0];
  const current =
    (showingHidden ? hiddenThread : undefined) ||
    entries.find((entry) => entry.conversation_id === activeId) ||
    (firstPage && {
      conversation_id: activeId,
      type: firstPage.conversation_type,
      display_name: firstPage.group_name,
      display_avatar_url: firstPage.group_avatar_url,
    });
  const historyDenied = isAxiosError(messages.error) &&
    [401, 403, 404].includes(messages.error.response?.status ?? 0);
  const directIds = [
    ...new Set(
      entries
        .filter((entry) => entry.type === "DIRECT")
        .map((entry) => entry.conversation_id)
        .filter(validId),
    ),
  ].sort((a, b) => a - b);

  const presence = useQuery({
    queryKey: ["chat-presence", directIds],
    enabled: directIds.length > 0,
    refetchInterval: 30000,
    retry: false,
    queryFn: ({ signal }) => getChatPresence(directIds, signal),
  });

  const byId = new Map<number, NonNullable<MessageList["messages"]>[number]>();
  if (!historyDenied) {
    // The latest page wins at overlapping cursor boundaries.
    for (const page of [...(messages.data?.pages || [])].reverse()) {
      for (const message of page.messages || []) {
        if (validId(message.message_id)) byId.set(message.message_id, message);
      }
    }
  }
  const unique = [...byId.values()].sort((a, b) =>
    (Date.parse(a.created_at || "") - Date.parse(b.created_at || "")) ||
    (a.message_id! - b.message_id!),
  );
  const newestId = unique.at(-1)?.message_id;

  useLayoutEffect(() => {
    const pane = messagePane.current;
    if (!pane) return;
    const changedThread = scrollThread.current !== activeId;
    scrollThread.current = activeId;
    const anchor = historyAnchor.current;
    if (!changedThread && anchor?.id === activeId && messages.isFetchingNextPage) return;
    if (anchor?.id === activeId && !changedThread) {
      pane.scrollTop = anchor.top + pane.scrollHeight - anchor.height;
      historyAnchor.current = undefined;
    } else if (changedThread || atBottom.current) {
      pane.scrollTop = pane.scrollHeight;
    }
    atBottom.current = pane.scrollHeight - pane.clientHeight - pane.scrollTop < 64;
  }, [activeId, newestId, messages.isFetchingNextPage, messages.data]);

  useEffect(() => {
    if (!firstPage || historyDenied) return;
    // The newest REST history page also advances the viewer's server read position.
    void client.invalidateQueries({ queryKey: showingHidden ? hiddenKey : ["conversations"] });
  }, [firstPage, historyDenied, showingHidden, client]);

  useEffect(() => {
    return () => {
      timers.current.forEach(clearTimeout);
      clearTimeout(typingTimer.current);
    };
  }, []);

  useEffect(() => {
    setTyping(false);
    clearTimeout(typingTimer.current);
    lastTyping.current = 0;
    if (!connection || !validId(activeId) || !validId(profile.data?.user_id) || historyDenied) return;
    const userId = profile.data.user_id;
    const unsubscribe = connection.subscribeTyping(activeId, (event) => {
      const typist = event.user_id ?? event.sender_id;
      if (!validId(typist) || typist === userId) return;
      const isTyping = event.is_typing ?? event.typing;
      clearTimeout(typingTimer.current);
      setTyping(!!isTyping);
      if (isTyping) typingTimer.current = setTimeout(() => setTyping(false), 4000);
    });
    const unsubscribeEvents = connection.subscribeEvents?.((event) => {
      if (event.event_type === "MESSAGE_READ" && event.conversation_id === activeId &&
          validId(event.message_id) && validId(event.reader?.user_id) && event.reader.user_id !== userId) {
        setConfirmedRead({ id: activeId, messageId: event.message_id });
      }
    });
    return () => {
      unsubscribe();
      unsubscribeEvents?.();
      clearTimeout(typingTimer.current);
      clearTimeout(typingIdle.current);
      if (lastTyping.current)
        connection.send("/app/chat.typing", { conversation_id: activeId, is_typing: false });
    };
  }, [activeId, connection, historyDenied, profile.data?.user_id]);

  useEffect(() => {
    if (connected) return;
    lastReadSent.current.clear();
    lastTyping.current = 0;
    clearTimeout(typingTimer.current);
    setTyping(false);
  }, [connected]);

  useEffect(() => {
    const pending = sent[activeId];
    if (!pending) return;
    const echoed = messages.data?.pages[0]?.messages?.some(
        (message) =>
          message.sender_id === profile.data?.user_id &&
          !message.revoked && message.content === pending.content &&
          JSON.stringify(message.media_urls || []) === JSON.stringify(pending.mediaUrls || []) &&
          validId(message.message_id) &&
          !pending.knownIds.includes(message.message_id),
      );
    if (echoed) {
      clearAttachment(activeId);
      pendingSends.current.delete(activeId);
      setDrafts((current) =>
        current[activeId]?.trim() === pending.content
          ? { ...current, [activeId]: "" }
          : current,
      );
      setSent((current) => {
        const next = { ...current };
        delete next[activeId];
        return next;
      });
      setSendErrors((current) => ({ ...current, [activeId]: "" }));
    }
  }, [messages.data, activeId, profile.data?.user_id, sent]);

  const create = useMutation({
    mutationFn: createDirectConversation,
    onSuccess: async (result) => {
      setHiddenThread(undefined);
      await client.invalidateQueries({ queryKey: ["conversations"] });
      if (validId(result.conversation_id))
        setParams({ id: String(result.conversation_id) });
      setFinding(false);
      setSearch("");
    },
  });

  const remove = useMutation({
    mutationFn: (target: DeleteTarget) => deleteMessage(target),
    onSuccess: async (_data, target) => {
      setDeleteTarget(undefined);
      const key = ["chat-messages", target.conversationId];
      await client.cancelQueries({ queryKey: key });
      client.setQueriesData<InfiniteData<MessageList>>({ queryKey: key }, (previous) =>
        previous && {
          ...previous,
          pages: previous.pages.map((page) => ({
            ...page,
            messages: page.messages?.flatMap((message) => {
              if (message.message_id !== target.id) return [message];
              return target.scope === "ME" ? [] :
                [{ ...message, revoked: true, media_urls: [], content: "" }];
            }),
          })),
        },
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ["conversations"] }),
        client.invalidateQueries({ queryKey: hiddenKey }),
      ]);
    },
  });

  async function send(event: FormEvent) {
    event.preventDefault();
    const file = attachment?.file;
    const content = draft.trim() || file?.name || "";
    if (
      !content ||
      !validId(activeId) ||
      pendingSends.current.has(activeId) ||
      !messages.data || historyDenied
    )
      return;
    pendingSends.current.add(activeId);
    setActiveError("");
    let mediaUrls: string[] = [];
    let messageType: "TEXT" | "IMAGE" | "GIF" | "VIDEO" = "TEXT";
    if (file) {
      setUploadingChat(true);
      try {
        const url = attachment?.url || (await uploadMedia(file, "CHAT")).url!;
        mediaUrls = [url];
        setAttachments((current) => current[activeId]?.file === file
          ? { ...current, [activeId]: { file, url } }
          : current);

        messageType = file.type.startsWith("video/")
          ? "VIDEO"
          : file.type === "image/gif"
            ? "GIF"
            : "IMAGE";
      } catch (cause) {
        pendingSends.current.delete(activeId);
        if (activeConversation.current === activeId)
          setActiveError(errorMessage(cause));
        return;
      } finally {
        setUploadingChat(false);
      }
      if (
        activeConversation.current !== activeId ||
        getSession().revision !== sessionRevision.current ||
        (showingHidden && hiddenExpiry <= Date.now())
      ) {
        pendingSends.current.delete(activeId);
        return;
      }
    }
    if (
      !connection?.send("/app/chat.send", {
        conversation_id: activeId,
        content,
        message_type: messageType,
        media_urls: mediaUrls,
      })
    ) {
      pendingSends.current.delete(activeId);
      setSendErrors((current) => ({
        ...current,
        [activeId]:
          "Mất kết nối. Nội dung được giữ lại để bạn gửi khi kết nối trở lại.",
      }));
      return;
    }
    setSent((current) => ({
      ...current,
      [activeId]: {
        content,
        knownIds: unique.map((message) => message.message_id!),
        mediaUrls,
      },
    }));
    setSendErrors((current) => ({
      ...current,
      [activeId]:
        "Đã gửi qua kết nối. Đang kiểm tra tin nhắn trên máy chủ; bản soạn được giữ lại.",
    }));
    atBottom.current = true;
    clearTimeout(typingIdle.current);
    if (lastTyping.current)
      connection?.send("/app/chat.typing", { conversation_id: activeId, is_typing: false });
    lastTyping.current = 0;
    const timer = setTimeout(() => {
      void client.invalidateQueries({ queryKey: ["chat-messages", activeId] });
      timers.current.delete(timer);
    }, 700);
    timers.current.add(timer);
  }

  const lastIncoming = [...unique].reverse().find((message) =>
    validId(message.sender_id) && message.sender_id !== profile.data?.user_id,
  )?.message_id;
  useEffect(() => {
    function markRead() {
      if (!connected || document.visibilityState !== "visible" || !validId(activeId) ||
          !validId(lastIncoming) || !validId(profile.data?.user_id)) return;
      if ((lastReadSent.current.get(activeId) || 0) >= lastIncoming) return;
      if (connection?.send("/app/chat.read", { conversation_id: activeId, message_id: lastIncoming }))
        lastReadSent.current.set(activeId, lastIncoming);
    }
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [activeId, connected, lastIncoming, profile.data?.user_id, connection]);

  return (
    <div
      className={`x-chat-page ${validId(activeId) ? "x-chat-has-active" : ""}`}
    >
      {/* Left Pane: Conversation List */}
      <aside className="x-chat-list" aria-label="Danh sách hội thoại">
        <div className="x-chat-list-header">
          <h1>Tin nhắn</h1>
          <div className="x-chat-list-actions">
            <button
              type="button"
              className="x-icon-btn"
              aria-label="Soạn mới"
              title="Soạn mới"
              onClick={() => setFinding(!finding)}
            >
              <PenSquare size={19} />
            </button>
          </div>
        </div>

        <div className="x-chat-quick-bar">
          <button
            type="button"
            className="x-chat-quick-btn"
            title="Lời mời vào nhóm"
            onClick={() => setInvitationsOpen(true)}
          >
            <Mail size={14} aria-hidden="true" />
            <span>Lời mời</span>
          </button>
          <button
            type="button"
            className="x-chat-quick-btn"
            title="Tạo nhóm chat mới"
            onClick={() => setGroupDialog("create")}
          >
            <Users size={14} aria-hidden="true" />
            <span>Tạo nhóm</span>
          </button>
          <button
            type="button"
            className="x-chat-quick-btn"
            title="Kho chat ẩn"
            onClick={() => setHiddenOpen(true)}
          >
            <Lock size={14} aria-hidden="true" />
            <span>Chat ẩn</span>
          </button>
        </div>

        {finding && (
          <div className="x-chat-find">
            <input
              aria-label="Tìm người để nhắn tin"
              placeholder="Tìm người dùng…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {searchResults.data?.pages
              .flatMap((p) => p.items || [])
              .filter(
                (item) =>
                  item.type === "USER" &&
                  item.user &&
                  item.user.user_id !== profile.data?.user_id,
              )
              .map((item) => (
                <button
                  type="button"
                  key={item.user!.user_id}
                  className="x-chat-find-item"
                  disabled={create.isPending}
                  onClick={() =>
                    validId(item.user?.user_id) &&
                    create.mutate(item.user!.user_id!)
                  }
                >
                  <Avatar name={item.user?.full_name} url={item.user?.avatar_url} />
                  <span>{item.user?.full_name || `Người dùng #${item.user?.user_id}`}</span>
                </button>
              ))}
            {create.isError && (
              <ErrorNotice message={errorMessage(create.error)} />
            )}
            {searchResults.isFetching && (
              <p role="status" className="x-post-meta">
                Đang tìm người dùng…
              </p>
            )}
            {searchResults.isError && (
              <QueryError
                error={searchResults.error}
                retry={() => void searchResults.refetch()}
              />
            )}
          </div>
        )}

        {conversations.isPending ? (
          <Loading label="Đang tải hội thoại…" />
        ) : !entries.length && !conversations.isError ? (
          <p className="x-post-meta" style={{ padding: "24px 16px" }}>
            Chưa có hội thoại
          </p>
        ) : (
          entries.map((c) => {
            const isOnline =
              c.type === "DIRECT" &&
              validId(c.conversation_id) &&
              !presence.isError &&
              presence.data?.[c.conversation_id] === true;
            const listTime = formatListTime(c.last_message?.created_at || c.updated_at);
            return (
              <button
                type="button"
                key={c.conversation_id}
                className={`x-chat-row ${c.conversation_id === activeId ? "x-chat-row-active" : ""}`}
                onClick={() => {
                  if (validId(c.conversation_id)) {
                    setHiddenThread(undefined);
                    setParams({ id: String(c.conversation_id) });
                  }
                }}
              >
                <span className="x-chat-avatar-wrap">
                  <Avatar name={c.display_name} url={c.display_avatar_url} />
                  {isOnline && (
                    <span className="x-chat-online-dot" aria-label="Đang hoạt động" />
                  )}
                </span>
                <span className="x-chat-row-body">
                  <span className="x-chat-row-top">
                    <strong>{c.display_name || "Hội thoại"}</strong>
                    {listTime && <span className="x-chat-row-time">{listTime}</span>}
                  </span>
                  <span className="x-chat-row-bottom">
                    <small
                      className={`x-chat-row-preview ${
                        c.unread_count ? "x-chat-row-preview-unread" : ""
                      }`}
                    >
                      {c.last_message?.revoked
                        ? "Tin nhắn đã được thu hồi"
                        : c.last_message?.content || "Chưa có tin nhắn"}
                    </small>
                    {!!c.unread_count && (
                      <b className="x-chat-unread">{c.unread_count}</b>
                    )}
                  </span>
                </span>
              </button>
            );
          })
        )}

        {conversations.isError && (
          <QueryError
            error={conversations.error}
            retry={() =>
              void (conversations.isFetchNextPageError
                ? conversations.fetchNextPage()
                : conversations.refetch())
            }
          />
        )}
        <LoadMore
          hasNext={!!conversations.hasNextPage}
          pending={conversations.isFetchingNextPage}
          load={() => void conversations.fetchNextPage()}
        />
      </aside>

      {/* Modals */}
      {hiddenOpen && (
        <HiddenChats
          expiresAt={hiddenExpiry}
          onUnlock={setHiddenExpiry}
          onLock={() => {
            setHiddenExpiry(0);
            setHiddenThread(undefined);
            setGroupDialog(undefined);
            if (hiddenId) clearAttachment(hiddenId);
            client.removeQueries({ queryKey: hiddenKey });
            if (hiddenId)
              client.removeQueries({ queryKey: ["chat-messages", hiddenId] });
          }}
          onOpen={(item) => {
            setParams({});
            setHiddenThread(item);
            setHiddenOpen(false);
          }}
          onClose={() => setHiddenOpen(false)}
        />
      )}
      {groupDialog === "create" && (
        <CreateChatGroup
          onClose={() => setGroupDialog(undefined)}
          onOpen={(id) => {
            setGroupDialog(undefined);
            setHiddenThread(undefined);
            setParams({ id: String(id) });
          }}
        />
      )}
      {groupDialog === "manage" &&
        current &&
        validId(current.conversation_id) && (
          <ManageChatGroup
            group={{ ...current, conversation_id: current.conversation_id }}
            userId={profile.data?.user_id}
            onClose={() => setGroupDialog(undefined)}
            onLeave={() => {
              setGroupDialog(undefined);
              setHiddenThread(undefined);
              setParams({});
            }}
          />
        )}
      {invitationsOpen && (
        <GroupInvitations
          onClose={() => setInvitationsOpen(false)}
          onOpen={(id) => {
            setInvitationsOpen(false);
            setHiddenThread(undefined);
            setParams({ id: String(id) });
          }}
        />
      )}

      {/* Right Pane: Active Conversation */}
      <section className="x-chat-main" aria-label="Nội dung hội thoại">
        {!validId(activeId) ? (
          <div className="x-chat-empty">
            <span className="x-chat-empty-icon" aria-hidden="true">
              <MessageCircle size={32} />
            </span>
            <h2>Chọn một hội thoại</h2>
          </div>
        ) : (
          <>
            <header className="x-chat-main-header">
              <div className="x-chat-main-title">
                <button
                  type="button"
                  className="x-icon-btn x-chat-back"
                  aria-label="Trở về danh sách hội thoại"
                  onClick={() => {
                    setHiddenThread(undefined);
                    setParams({});
                  }}
                >
                  <ArrowLeft size={20} />
                </button>
                <span className="x-chat-avatar-wrap">
                  <Avatar
                    name={current?.display_name}
                    url={current?.display_avatar_url}
                  />
                  {current?.type === "DIRECT" &&
                    !presence.isError &&
                    presence.data?.[activeId] === true && (
                      <span className="x-chat-online-dot" aria-label="Đang hoạt động" />
                    )}
                </span>
                <div className="x-chat-main-identity">
                  <strong title={current?.display_name}>{current?.display_name || "Hội thoại"}</strong>
                  {!connected ? (
                    <span className="x-chat-conn" role="status">Đang kết nối lại…</span>
                  ) : current?.type === "GROUP" ? (
                    <span className="x-chat-main-subtitle">Cuộc trò chuyện nhóm</span>
                  ) : !presence.isError && presence.data?.[activeId] != null ? (
                    <span
                      className={`x-chat-main-subtitle ${
                        presence.data[activeId] ? "x-chat-main-subtitle-online" : ""
                      }`}
                    >
                      {presence.data[activeId] ? "Đang hoạt động" : "Không hoạt động"}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="x-chat-main-actions">
                {current?.type === "GROUP" && (
                  <button
                    type="button"
                    className="x-icon-btn"
                    aria-label="Quản lý nhóm"
                    title="Quản lý nhóm"
                    onClick={() => setGroupDialog("manage")}
                  >
                    <Settings2 size={18} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="x-icon-btn"
                  aria-label={hiddenThread ? "Bỏ ẩn" : "Ẩn hội thoại"}
                  title={hiddenThread ? "Bỏ ẩn" : "Ẩn hội thoại"}
                  disabled={visibility.isPending || historyDenied}
                  onClick={() => {
                    visibility.reset();
                    setVisibilityTarget({ id: activeId, hide: !hiddenThread });
                  }}
                >
                  {hiddenThread ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
                </button>
              </div>
            </header>

            <div
              className="x-chat-messages"
              aria-live="polite"
              ref={messagePane}
              onScroll={(event) => {
                const pane = event.currentTarget;
                atBottom.current = pane.scrollHeight - pane.clientHeight - pane.scrollTop < 64;
              }}
            >
              {messages.isPending ? (
                <Loading label="Đang tải tin nhắn…" />
              ) : (
                <>
                  {messages.hasNextPage && !historyDenied && (
                    <button
                      type="button"
                      className="button button-secondary"
                      style={{ alignSelf: "center" }}
                      disabled={messages.isFetchingNextPage}
                      onClick={() => {
                        const pane = messagePane.current;
                        if (pane) historyAnchor.current = { id: activeId, height: pane.scrollHeight, top: pane.scrollTop };
                        void messages.fetchNextPage();
                      }}
                    >
                      {messages.isFetchingNextPage
                        ? "Đang tải…"
                        : "Xem tin nhắn cũ"}
                    </button>
                  )}

                  {!unique.length && !messages.isError && (
                    <p className="x-post-meta" style={{ alignSelf: "center", padding: "24px 0" }}>
                      Chưa có tin nhắn
                    </p>
                  )}

                  {unique.map((m, idx) => {
                    const prev = unique[idx - 1];
                    const next = unique[idx + 1];
                    const showDay =
                      !prev || messageDayKey(prev.created_at) !== messageDayKey(m.created_at);
                    const dayLabel = showDay ? formatDayLabel(m.created_at) : "";
                    if (m.message_type === "SYSTEM") {
                      return (
                        <div key={m.message_id} style={{ display: "contents" }}>
                          {dayLabel && (
                            <div className="x-chat-date-divider">
                              <span>{dayLabel}</span>
                            </div>
                          )}
                          <p className="x-chat-system">{m.content}</p>
                        </div>
                      );
                    }
                    const isMine = m.sender_id === profile.data?.user_id;
                    const samePrev = sameMessageGroup(prev, m);
                    const sameNext = sameMessageGroup(m, next);
                    const shapeClass = !samePrev && !sameNext
                      ? ""
                      : isMine
                        ? !samePrev
                          ? "x-chat-bubble-out-first"
                          : sameNext
                            ? "x-chat-bubble-out-mid"
                            : "x-chat-bubble-out-last"
                        : !samePrev
                          ? "x-chat-bubble-in-first"
                          : sameNext
                            ? "x-chat-bubble-in-mid"
                            : "x-chat-bubble-in-last";
                    const hasMedia = !m.revoked && !!m.media_urls?.length;
                    const isRead =
                      confirmedRead?.id === activeId &&
                      confirmedRead.messageId === m.message_id &&
                      isMine &&
                      !m.revoked;
                    const showMeta = !sameNext || isRead;
                    const showSenderName =
                      !isMine && !samePrev && current?.type === "GROUP";
                    return (
                      <div key={m.message_id} style={{ display: "contents" }}>
                        {dayLabel && (
                          <div className="x-chat-date-divider">
                            <span>{dayLabel}</span>
                          </div>
                        )}
                        <div
                          className={`x-chat-msg-row ${isMine ? "x-chat-msg-row-mine" : ""} ${
                            !samePrev ? "x-chat-msg-row-new-group" : ""
                          }`}
                        >
                          {!isMine && (
                            <span className="x-chat-msg-avatar-slot">
                              {!sameNext && (
                                <Avatar
                                  name={m.sender_name || current?.display_name}
                                  url={
                                    current?.type === "DIRECT"
                                      ? current?.display_avatar_url
                                      : undefined
                                  }
                                />
                              )}
                            </span>
                          )}
                          <div className="x-chat-msg-col">
                            {showSenderName && (
                              <span className="x-chat-msg-sender">
                                {m.sender_name || "Thành viên"}
                              </span>
                            )}
                            <div className="x-chat-msg-line">
                              <div
                                title={formatTime(m.created_at)}
                                className={`x-chat-bubble ${isMine ? "x-chat-mine" : ""} ${
                                  m.revoked ? "x-chat-revoked" : ""
                                } ${hasMedia ? "x-chat-bubble-media" : ""} ${shapeClass}`}
                              >
                                {hasMedia &&
                                  m.media_urls?.map((url, index) => {
                                    const src = imageUrl(url);
                                    if (!src) return null;
                                    return m.message_type === "VIDEO" ? (
                                      <video
                                        key={index}
                                        src={src}
                                        controls
                                        preload="metadata"
                                      />
                                    ) : (
                                      <a
                                        key={index}
                                        href={src}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        <img
                                          src={src}
                                          alt="Ảnh đính kèm"
                                          loading="lazy"
                                          referrerPolicy="no-referrer"
                                        />
                                      </a>
                                    );
                                  })}
                                {(m.revoked || !hasMedia || m.content) && (
                                  <p>
                                    {m.revoked ? "Tin nhắn đã được thu hồi" : m.content}
                                  </p>
                                )}
                              </div>
                              <div className="x-chat-msg-actions-float">
                                <button
                                  type="button"
                                  className="x-chat-revoke x-chat-revoke-danger"
                                  aria-label="Xóa tin nhắn phía tôi"
                                  title="Xóa phía tôi"
                                  disabled={remove.isPending}
                                  onClick={() => {
                                    remove.reset();
                                    setDeleteTarget({
                                      id: m.message_id!,
                                      conversationId: activeId,
                                      scope: "ME",
                                    });
                                  }}
                                >
                                  <Trash2 size={14} />
                                </button>
                                {validId(profile.data?.user_id) &&
                                  isMine &&
                                  !m.revoked && (
                                    <button
                                      type="button"
                                      className="x-chat-revoke"
                                      aria-label="Thu hồi tin nhắn"
                                      title="Thu hồi tin nhắn"
                                      disabled={remove.isPending}
                                      onClick={() => {
                                        remove.reset();
                                        setDeleteTarget({
                                          id: m.message_id!,
                                          conversationId: activeId,
                                          scope: "EVERYONE",
                                        });
                                      }}
                                    >
                                      <Undo2 size={14} />
                                    </button>
                                  )}
                              </div>
                            </div>
                            {showMeta && (
                              <span className="x-chat-msg-meta">
                                <span>{formatClock(m.created_at)}</span>
                                {isRead && <span className="x-chat-read-flag">Đã đọc</span>}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {typing && (
                    <div className="x-chat-msg-row x-chat-msg-row-new-group" aria-label="Đang soạn tin">
                      <span className="x-chat-msg-avatar-slot">
                        <Avatar
                          name={current?.display_name}
                          url={current?.display_avatar_url}
                        />
                      </span>
                      <div className="x-chat-typing-bubble" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  )}
                  {remove.isError && (
                    <ErrorNotice message={errorMessage(remove.error)} />
                  )}
                  {messages.isError && (
                    <QueryError
                      error={messages.error}
                      retry={() =>
                        void (messages.isFetchNextPageError
                          ? messages.fetchNextPage()
                          : messages.refetch())
                      }
                    />
                  )}
                </>
              )}
            </div>

            <footer className="x-chat-footer">
              {visibility.isError && !visibilityTarget && (
                <ErrorNotice message={errorMessage(visibility.error)} />
              )}
              {activeError && <ErrorNotice message={activeError} />}

              {attachment && (
                <div className="x-chat-attach-chip">
                  <span>{attachment.file.name}</span>
                  <button
                    type="button"
                    className="x-icon-btn"
                    style={{ width: 22, height: 22 }}
                    aria-label={`Bỏ tệp ${attachment.file.name}`}
                    disabled={uploadingChat || !!sent[activeId] || historyDenied}
                    onClick={() => removeAttachment.request({
                      title: "Bỏ tệp đính kèm?",
                      description: `“${attachment.file.name}” sẽ bị bỏ khỏi tin nhắn đang soạn.`,
                      confirmLabel: "Bỏ tệp",
                      onConfirm: () => clearAttachment(activeId),
                    })}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <form
                className="x-chat-compose"
                onSubmit={(event) => void send(event)}
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*,video/*"
                  className="sr-only"
                  aria-label="Đính kèm ảnh hoặc video"
                  disabled={uploadingChat || !!sent[activeId] || historyDenied}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file && /^(image|video)\//.test(file.type))
                      setAttachments((current) => ({ ...current, [activeId]: { file } }));
                    event.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className="x-icon-btn"
                  aria-label="Đính kèm ảnh hoặc video"
                  disabled={uploadingChat || !!sent[activeId] || historyDenied}
                  onClick={() => fileInput.current?.click()}
                >
                  <ImagePlus size={19} />
                </button>
                <input
                  aria-label="Nội dung tin nhắn"
                  placeholder="Viết tin nhắn…"
                  value={draft}
                  disabled={!!sent[activeId] || historyDenied}
                  maxLength={2000}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    clearTimeout(typingIdle.current);
                    const typingNow = !!e.target.value.trim();
                    const stopTyping = () => {
                      if (lastTyping.current)
                        connection?.send("/app/chat.typing", { conversation_id: activeId, is_typing: false });
                      lastTyping.current = 0;
                    };
                    if (!typingNow) {
                      stopTyping();
                      return;
                    }
                    const now = Date.now();
                    if (now - lastTyping.current >= 2000 && connection?.send("/app/chat.typing", {
                      conversation_id: activeId,
                      is_typing: true,
                    })) lastTyping.current = now;
                    typingIdle.current = setTimeout(stopTyping, 3000);
                  }}
                />
                <button
                  type="submit"
                  className="x-chat-send-btn"
                  aria-label="Gửi tin nhắn"
                  disabled={
                    uploadingChat ||
                    (!draft.trim() && !attachment) ||
                    !connected ||
                    !!sent[activeId] ||
                    !messages.data || historyDenied
                  }
                >
                  <Send size={16} aria-hidden="true" />
                  <span>{uploadingChat ? "Đang tải…" : "Gửi"}</span>
                </button>
              </form>

              {sendError && (
                <p className="x-post-meta" role="status">
                  {sendError}
                </p>
              )}
              {sent[activeId] && (
                <div className="x-chat-pending-bar">
                  <button
                    type="button"
                    className="text-button"
                    disabled={messages.isFetching}
                    onClick={() => void messages.refetch()}
                  >
                    Kiểm tra tin nhắn
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setEditPending(activeId)}
                  >
                    Giữ bản soạn để chỉnh sửa
                  </button>
                </div>
              )}
            </footer>
          </>
        )}
      </section>

      {deleteTarget && (
        <ConfirmDialog
          title={deleteTarget.scope === "ME" ? "Xóa tin nhắn phía tôi?" : "Thu hồi tin nhắn?"}
          description={deleteTarget.scope === "ME"
            ? "Tin nhắn sẽ biến mất khỏi lịch sử của bạn."
            : "Tin nhắn sẽ được thu hồi với mọi thành viên."}
          confirmLabel={deleteTarget.scope === "ME" ? "Xóa phía tôi" : "Thu hồi"}
          pending={remove.isPending}
          error={remove.isError ? errorMessage(remove.error) : undefined}
          onClose={() => setDeleteTarget(undefined)}
          onConfirm={() => remove.mutate(deleteTarget)}
        />
      )}

      {editPending !== undefined && (
        <ConfirmDialog
          title="Tiếp tục chỉnh sửa bản soạn?"
          description="Tin nhắn trước chưa được xác nhận. Hãy kiểm tra lịch sử để tránh gửi trùng. Nội dung bản soạn sẽ được giữ lại."
          confirmLabel="Tiếp tục chỉnh sửa"
          tone="warning"
          pending={false}
          onClose={() => setEditPending(undefined)}
          onConfirm={() => {
            const id = editPending;
            pendingSends.current.delete(id);
            setSent((current) => {
              const next = { ...current };
              delete next[id];
              return next;
            });
            setSendErrors((current) => ({
              ...current,
              [id]: "Bản soạn được giữ lại. Hãy kiểm tra lịch sử trước khi gửi lại.",
            }));
            setEditPending(undefined);
          }}
        />
      )}
      {visibilityTarget && <ConfirmDialog
        title={visibilityTarget.hide ? "Ẩn hội thoại?" : "Bỏ ẩn hội thoại?"}
        description={visibilityTarget.hide
          ? "Hội thoại sẽ chuyển vào Chat ẩn. Tin nhắn vẫn được giữ trong hội thoại."
          : "Hội thoại sẽ hiện lại trong danh sách tin nhắn của bạn."}
        confirmLabel={visibilityTarget.hide ? "Ẩn hội thoại" : "Bỏ ẩn hội thoại"}
        tone="warning"
        pending={visibility.isPending}
        error={visibility.isError ? errorMessage(visibility.error) : undefined}
        onConfirm={() => visibility.mutate(visibilityTarget)}
        onClose={() => { visibility.reset(); setVisibilityTarget(undefined); }}
      />}
      {removeAttachment.dialog}
    </div>
  );
}
