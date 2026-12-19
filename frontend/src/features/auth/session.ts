import { useSyncExternalStore } from "react";
import type { Tokens } from "./types";

// Tokens never enter localStorage/localStorage or the URL.
let state: { tokens: Tokens | null; notice: string | null; revision: number } =
  { tokens: null, notice: null, revision: 0 };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const logoutKey = "snsqb.signed_out";
let signedOut = false;

export function suppressSessionRestore() {
  signedOut = true;
  try { localStorage.setItem(logoutKey, "1"); } catch { /* Storage may be disabled. */ }
}

export function sessionRestoreSuppressed() {
  try { return signedOut || localStorage.getItem(logoutKey) === "1"; }
  catch { return signedOut; }
}

export const getSession = () => state;
export function setSession(
  tokens: Tokens | null,
  notice: string | null = null,
) {
  if (tokens) {
    signedOut = false;
    try { localStorage.removeItem(logoutKey); } catch { /* Storage may be disabled. */ }
  }
  state = { tokens, notice, revision: state.revision + 1 };
  listeners.forEach((listener) => listener());
}
export function rotateTokens(tokens: Tokens) {
  state = { ...state, tokens };
  listeners.forEach((listener) => listener());
}
export const useSession = () => useSyncExternalStore(subscribe, getSession);

let fallbackDeviceId: string | undefined;
export function getDeviceId() {
  try {
    const stored = localStorage.getItem("snsqb.device_id");
    if (stored) return stored;
    const id = `web-browser-${crypto.randomUUID()}`;
    localStorage.setItem("snsqb.device_id", id);
    return id;
  } catch {
    // Storage may be disabled by the browser; authentication must still work.
    return (fallbackDeviceId ??= `web-browser-${crypto.randomUUID()}`);
  }
}
