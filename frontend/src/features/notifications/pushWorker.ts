/// <reference lib="webworker" />

import { initializeApp } from "firebase/app";
import { getMessaging } from "firebase/messaging/sw";
import { firebaseConfig } from "./firebaseConfig";
import { pushCache, pushMarker, pushSignal } from "./pushState";

const worker = self as unknown as ServiceWorkerGlobalScope;

worker.addEventListener("install", (event) => event.waitUntil(worker.skipWaiting()));

// Register before Firebase so its automatic display cannot expose a private
// title, body or URL from a queued message on a shared browser.
worker.addEventListener("push", (event) => {
  event.stopImmediatePropagation();
  event.waitUntil((async () => {
    if (!(await caches.match(pushMarker, { cacheName: pushCache }))) return;
    const windows = await worker.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) client.postMessage({ type: pushSignal });
    if (!windows.some((client) => client.visibilityState === "visible")) {
      await worker.registration.showNotification("SNSQB", {
        body: "Bạn có thông báo mới.",
        tag: pushCache,
      });
    }
  })());
});

worker.addEventListener("notificationclick", (event) => {
  event.stopImmediatePropagation();
  event.notification.close();
  event.waitUntil((async () => {
    if (!(await caches.match(pushMarker, { cacheName: pushCache }))) return;
    await worker.clients.openWindow("/notifications");
  })());
});

// Firebase still maintains its registration on subscription change.
getMessaging(initializeApp(firebaseConfig, "snsqb-push"));
