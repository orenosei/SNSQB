export const pushCache = "snsqb-web-push";
export const pushMarker = "/.snsqb-web-push-enabled";
export const pushStateChanged = "snsqb-push-registration-changed";
export const pushSignal = "snsqb-push-received";

const key = "snsqb.web-push.active";

export function activePush(): { userId: number; fid: string } | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (Number.isSafeInteger(value?.userId) && typeof value.fid === "string" && value.fid)
      return value;
  } catch {
    // Unavailable storage leaves the browser unsubscribed.
  }
}

export function rememberPush(value?: { userId: number; fid: string }) {
  if (value) localStorage.setItem(key, JSON.stringify(value));
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(pushStateChanged));
}

export function pushForUser(userId: number) {
  const active = activePush();
  if (active) return active.userId === userId ? active.fid : undefined;
  try {
    return localStorage.getItem(`snsqb.web-push.${userId}`) || undefined;
  } catch {
    return undefined;
  }
}

export function forgetLegacyPush(userId: number) {
  localStorage.removeItem(`snsqb.web-push.${userId}`);
}
