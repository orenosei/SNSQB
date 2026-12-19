import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { connectChat } from "./realtime";
import { useLocation } from "react-router";
import { api } from "../../lib/api";
import { useSession } from "../auth/session";

type Connection = ReturnType<typeof connectChat>;
const ChatContext = createContext<{
  connection: Connection | null;
  connected: boolean;
}>({ connection: null, connected: false });

export function ChatConnectionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const location = useLocation();
  const { tokens, revision } = useSession();
  const authenticated = !!tokens;
  const [started, setStarted] = useState(false);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (location.pathname === "/chat") setStarted(true);
  }, [location.pathname]);
  useEffect(() => {
    if (!started || !authenticated) return;
    setConnected(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reconcileAll = false;
    let closed = false;
    const affected = new Set<number>();
    const reconcile = () => {
      timer = undefined;
      void client.invalidateQueries({ queryKey: ["conversations"] });
      void client.invalidateQueries({ queryKey: ["hidden-conversations"] });
      const histories = client.getQueryCache().findAll({
        queryKey: ["chat-messages"],
        predicate: ({ queryKey }) => reconcileAll || affected.has(Number(queryKey[1])),
      });
      for (const history of histories) {
        // Let a requested older page finish before refreshing server history.
        void Promise.resolve(history.promise).catch(() => undefined).then(() => {
          if (closed || client.getQueryCache().get(history.queryHash) !== history) return;
          void client.invalidateQueries({
            queryKey: history.queryKey,
            exact: true,
            refetchType: document.visibilityState === "visible" ? "active" : "none",
          }, { cancelRefetch: false });
        });
      }
      if (reconcileAll) {
        void client.invalidateQueries({ queryKey: ["chat-presence"] });
        void client.invalidateQueries({ queryKey: ["chat-members"] });
        void client.invalidateQueries({ queryKey: ["chat-group-invitations"] });
      }
      affected.clear();
      reconcileAll = false;
    };
    const schedule = () => { timer ??= setTimeout(reconcile, 100); };
    const socket = connectChat((event) => {
      if (!event.conversation_id) reconcileAll = true;
      else if (event.event_type !== "MESSAGE_READ") affected.add(event.conversation_id);
      if (event.event_type && !["NEW_MESSAGE", "MESSAGE_READ"].includes(event.event_type)) {
        void client.invalidateQueries({ queryKey: ["chat-members"] });
        void client.invalidateQueries({ queryKey: ["chat-group-invitations"] });
      }
      schedule();
    }, (status) => {
      setConnected(status);
      if (status) {
        reconcileAll = true;
        schedule();
      }
    }, () => api.get("/users/me"));
    setConnection(socket);
    return () => {
      closed = true;
      clearTimeout(timer);
      socket.close();
    };
  }, [client, started, authenticated, revision]);
  return (
    <ChatContext.Provider value={{ connection, connected }}>
      {children}
    </ChatContext.Provider>
  );
}

export const useChatConnection = () => useContext(ChatContext);
