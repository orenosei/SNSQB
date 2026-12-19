import { Client, type StompSubscription } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { validId } from "../../lib/cursor";
import { getSession } from "../auth/session";

export interface ChatEvent {
  event_type?: string;
  conversation_id?: number;
  message_id?: number;
  sender_id?: number;
  user_id?: number;
  reader?: { user_id?: number };
  is_typing?: boolean;
  typing?: boolean;
}

function eventId(value: unknown) {
  const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return validId(id) ? id : undefined;
}

function chatEvent(body: string): ChatEvent | undefined {
  try {
    const event = JSON.parse(body);
    if (!event || typeof event !== "object" || Array.isArray(event)) return;
    const reader = Array.isArray(event.reader) ? event.reader[0] : event.reader;
    return {
      event_type: typeof event.event_type === "string" ? event.event_type : undefined,
      conversation_id: eventId(event.conversation_id),
      message_id: eventId(event.message_id),
      sender_id: eventId(event.sender_id),
      user_id: eventId(event.user_id),
      reader: reader ? { user_id: eventId(reader.user_id) } : undefined,
      is_typing: normalizeTyping(event.is_typing),
      typing: normalizeTyping(event.typing),
    };
  } catch {
    return undefined;
  }
}

function normalizeTyping(value: unknown) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
}

type TypingListener = { id: number; listen: (event: ChatEvent) => void };
type Destination = "/app/chat.send" | "/app/chat.read" | "/app/chat.typing";

export function connectChat(
  onEvent: (event: ChatEvent) => void,
  onStatus: (connected: boolean) => void,
  checkSession: () => Promise<unknown>,
) {
  const apiBase = import.meta.env.VITE_API_BASE_URL;
  // Production HTTP rewrites do not carry a WebSocket connection.
  const fallback = import.meta.env.DEV ? "/api/v1" : "https://snsqb.duckdns.org/api/v1";
  const websocketBase = apiBase && (import.meta.env.DEV || !apiBase.startsWith("/")) ? apiBase : fallback;
  const url = websocketBase.replace(/\/+$/, "") + "/ws";
  let typingSubscription: StompSubscription | undefined;
  let typingListener: TypingListener | undefined;
  let attempted = false;
  let closed = false;
  const revision = getSession().revision;
  const listeners = new Set<(event: ChatEvent) => void>();
  const client = new Client({
    webSocketFactory: () => new SockJS(url),
    reconnectDelay: 3000,
    connectionTimeout: 10000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    beforeConnect: async () => {
      if (attempted) {
        // REST already owns single-flight 401 refresh and session invalidation.
        await checkSession().catch(() => undefined);
      }
      attempted = true;
      const session = getSession();
      if (closed || session.revision !== revision || !session.tokens) {
        void client.deactivate();
        return;
      }
      client.connectHeaders = { Authorization: `Bearer ${session.tokens.access_token}` };
    },
    onConnect: () => {
      if (closed) return;
      client.subscribe("/user/queue/messages", (frame) => {
        const event = chatEvent(frame.body);
        if (!closed && event) {
          onEvent(event);
          listeners.forEach((listen) => listen(event));
        }
      });
      attachTyping();
      onStatus(true);
    },
    onWebSocketClose: () => {
      typingSubscription = undefined;
      if (!closed) onStatus(false);
    },
    onStompError: () => {
      if (!closed) {
        onStatus(false);
        client.forceDisconnect();
      }
    },
  });

  function attachTyping() {
    if (!client.connected) return;
    typingSubscription?.unsubscribe();
    const listener = typingListener;
    typingSubscription = listener && client.subscribe(`/topic/conv.${listener.id}.typing`, (frame) => {
      const event = chatEvent(frame.body);
      if (!closed && typingListener === listener && event &&
          (event.conversation_id === undefined || event.conversation_id === listener.id)) {
        listener.listen(event);
      }
    });
  }

  client.activate();
  return {
    subscribeEvents(listen: (event: ChatEvent) => void) {
      listeners.add(listen);
      return () => { listeners.delete(listen); };
    },
    subscribeTyping(id: number, listen: (event: ChatEvent) => void) {
      const listener = { id, listen };
      typingListener = listener;
      attachTyping();
      return () => {
        if (typingListener !== listener) return;
        typingListener = undefined;
        attachTyping();
      };
    },
    send(destination: Destination, body: object) {
      if (closed || !client.connected || getSession().revision !== revision) return false;
      try {
        client.publish({ destination, body: JSON.stringify(body) });
        return true;
      } catch {
        return false;
      }
    },
    close() {
      closed = true;
      listeners.clear();
      void client.deactivate();
    },
  };
}
