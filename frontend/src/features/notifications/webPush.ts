import { getApps, initializeApp } from "firebase/app";
import {
  getMessaging,
  isSupported,
  onRegistered,
  register,
  unregister,
} from "firebase/messaging";
import { api, ApiError, type ApiEnvelope, unwrap } from "../../lib/api";
import { getSession } from "../auth/session";
import { firebaseConfig, pushConfigured, vapidKey } from "./firebaseConfig";
import { activePush, forgetLegacyPush, pushForUser, pushCache, pushMarker, pushSignal, rememberPush } from "./pushState";
import workerUrl from "./pushWorker?worker&url";

function messagingClient() {
  const app =
    getApps().find((item) => item.name === "snsqb-push") ||
    initializeApp(firebaseConfig, "snsqb-push");
  return getMessaging(app);
}

async function waitForActivation(registration: ServiceWorkerRegistration) {
  if (registration.active?.state === "activated") return registration;
  const worker =
    registration.installing || registration.waiting || registration.active;
  if (!worker)
    throw new ApiError("Trình duyệt chưa khởi tạo được bộ nhận thông báo.");
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () =>
        finish(new ApiError("Bộ nhận thông báo chưa khởi động. Hãy thử lại.")),
      12000,
    );
    function finish(error?: Error) {
      clearTimeout(timeout);
      worker?.removeEventListener("statechange", changed);
      if (error) reject(error);
      else resolve();
    }
    function changed() {
      if (worker?.state === "activated") finish();
      if (worker?.state === "redundant")
        finish(new ApiError("Bộ nhận thông báo không thể khởi động."));
    }
    worker.addEventListener("statechange", changed);
    changed();
  });
  return registration;
}

async function registerBrowser(userId: number, interactive: boolean) {
  if (
    !pushConfigured ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator)
  ) {
    throw new ApiError("Thông báo đẩy chưa khả dụng trên trình duyệt này.");
  }
  const previousOwner = activePush()?.userId;
  if (previousOwner && previousOwner !== userId)
    throw new ApiError("Thiết bị còn liên kết với tài khoản khác. Hãy gỡ đăng ký từ tài khoản đó.");
  const revision = getSession().revision;
  const permission = interactive && Notification.permission === "default"
    ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") {
    throw new ApiError("Bạn cần cho phép thông báo trong cài đặt trình duyệt.");
  }
  if (!(await isSupported()))
    throw new ApiError("Trình duyệt này chưa hỗ trợ Firebase Messaging.");
  const messaging = messagingClient();
  const serviceWorkerRegistration = await waitForActivation(
    await navigator.serviceWorker.register(workerUrl, {
      type: import.meta.env.DEV ? "module" : "classic",
    }),
  );
  const fid = await new Promise<string>((resolve, reject) => {
    const unsubscribe = onRegistered(messaging, (installationId) => {
      cleanup();
      resolve(installationId);
    });
    const timer = setTimeout(() => {
      cleanup();
      reject(new ApiError("Firebase chưa trả về mã thiết bị. Hãy thử lại."));
    }, 15000);
    function cleanup() {
      clearTimeout(timer);
      unsubscribe();
    }
    void register(messaging, { vapidKey, serviceWorkerRegistration }).catch(
      (cause) => {
        cleanup();
        reject(cause);
      },
    );
  });
  if (getSession().revision !== revision || !getSession().tokens)
    throw new ApiError("Phiên đăng nhập đã thay đổi.");
  const previous = activePush();
  if (!previous || previous.userId !== userId || previous.fid !== fid || lastSyncedRevision !== revision) {
    unwrap(await api.post<ApiEnvelope<unknown>>("/devices/fid", { fid }));
    if (getSession().revision !== revision)
      throw new ApiError("Phiên đăng nhập đã thay đổi.");
    rememberPush({ userId, fid });
    forgetLegacyPush(userId);
    lastSyncedRevision = revision;
  }
  await (await caches.open(pushCache)).put(pushMarker, new Response("enabled"));
  return fid;
}

let lastSyncedRevision: number | undefined;
let pending: Promise<string> | undefined;
let stopping: Promise<void> | undefined;

export function enableWebPush(userId: number, interactive = true) {
  if (stopping) return Promise.reject(new ApiError("Thiết bị đang được gỡ đăng ký."));
  pending ??= registerBrowser(userId, interactive).finally(() => { pending = undefined; });
  return pending;
}

async function removeBrowserPush(userId: number) {
  const revision = getSession().revision;
  await caches.delete(pushCache).catch(() => undefined);
  // Wait for an in-progress registration before removing its server binding.
  await pending?.catch(() => undefined);
  const fid = pushForUser(userId);
  if (!fid) return;
  await caches.delete(pushCache).catch(() => undefined);
  const registration = await navigator.serviceWorker.getRegistration(workerUrl).catch(() => undefined);
  registration?.getNotifications({ tag: pushCache }).then((items) =>
    items.forEach((item) => item.close()),
  ).catch(() => undefined);
  await Promise.all([
    getSession().revision === revision && getSession().tokens
      ? api.post<ApiEnvelope<unknown>>("/devices/fid/unregister", { fid }, {
        signal: AbortSignal.timeout(4000),
      }).then(unwrap) : undefined,
    unregister(messagingClient()),
  ]);
  forgetLegacyPush(userId);
  rememberPush();
  lastSyncedRevision = undefined;
}

export function disableWebPush(userId: number) {
  stopping ??= removeBrowserPush(userId).finally(() => { stopping = undefined; });
  return stopping;
}

export function watchWebPush(userId: number, onNotification: () => void) {
  if (!pushConfigured || !("serviceWorker" in navigator) || !("Notification" in window))
    return;
  const sync = () => {
    const previous = activePush();
    if (previous && previous.userId !== userId) {
      void caches.delete(pushCache).catch(() => undefined);
      return;
    }
    if (!pushForUser(userId)) return;
    const work = Notification.permission === "granted"
      ? enableWebPush(userId, false) : disableWebPush(userId);
    void work.catch(() => undefined);
  };
  function receive(event: MessageEvent) {
    if (event.data?.type === pushSignal && activePush()?.userId === userId)
      onNotification();
  }
  navigator.serviceWorker.addEventListener("message", receive);
  window.addEventListener("focus", sync);
  sync();
  return () => {
    window.removeEventListener("focus", sync);
    navigator.serviceWorker.removeEventListener("message", receive);
    if (!getSession().tokens) void caches.delete(pushCache).catch(() => undefined);
  };
}
