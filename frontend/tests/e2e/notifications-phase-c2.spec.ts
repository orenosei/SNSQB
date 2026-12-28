import { expect, ok, signIn, test } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

test("post notification opens the post directly and marks it as read", async ({ page }) => {
  await installSocialMock(page, socialState());
  await page.route("**/api/v1/notifications?*", route => route.fulfill({ json: ok({
    unread_count: 1,
    items: [{ notification_id: 77, title: "Có bình luận mới", type: "NEW_COMMENT",
      target: { type: "POST", target_id: 10 }, metadata: { source: 55 } }],
  }) }));
  await page.route("**/api/v1/notifications/77/read", route => route.fulfill({ json: ok(null) }));
  await signIn(page);
  await goTo(page, "/notifications");
  const read = page.waitForRequest(request => request.method() === "POST" && request.url().endsWith("/notifications/77/read"));
  await page.getByRole("link", { name: "Có bình luận mới" }).click();
  await read;
  await expect(page).toHaveURL("/posts/10");
  await expect(page.getByText("Cùng thảo luận về cấu trúc dữ liệu nhé!")).toBeVisible();
});

test("overlapping notification pages are deduplicated and read-all resyncs the unread badge", async ({ page }) => {
  let readAll = false;
  const readAt = "2026-12-19T00:00:00Z";
  await page.route("**/api/v1/notifications**", route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/read-all")) {
      expect(route.request().method()).toBe("POST");
      readAll = true;
      return route.fulfill({ json: ok(null) });
    }
    const items = [{ notification_id: 55, title: "Thông báo xuất hiện ở hai trang", read_at: readAll ? readAt : null }];
    if (url.searchParams.has("after")) items.push({ notification_id: 54, title: "Thông báo trang sau", read_at: readAll ? readAt : null });
    return route.fulfill({ json: ok({ items, unread_count: readAll ? 0 : 2,
      pagination: { after: 55, has_next: true } }) });
  });
  await signIn(page);
  await goTo(page, "/notifications");
  await expect(page.getByText("2 thông báo chưa đọc")).toBeVisible();
  await page.getByRole("button", { name: "Xem thêm" }).click();
  await expect(page.getByText("Thông báo trang sau")).toBeVisible();
  await expect(page.getByText("Thông báo xuất hiện ở hai trang")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Xem thêm" })).toHaveCount(0);
  await page.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }).click();
  await expect(page.getByText("Bạn đã xem hết thông báo")).toBeVisible();
  await expect(page.getByLabel("2 thông báo chưa đọc")).toHaveCount(0);
});

test("browser permission and refreshed FID are scoped to the signed-in device", async ({ page }) => {
  await page.addInitScript(() => {
    let permission: NotificationPermission = "default";
    Object.defineProperty(Notification, "permission", { get: () => permission });
    Notification.requestPermission = async () => {
      permission = "granted";
      return permission;
    };
    window.addEventListener("mock-permission-revoked", () => { permission = "denied"; });
    window.addEventListener("mock-permission-granted", () => { permission = "granted"; });
    navigator.serviceWorker.register = async () => ({
      active: { state: "activated" },
    }) as ServiceWorkerRegistration;
  });
  const js = (body: string) => ({ contentType: "text/javascript", body });
  await page.route("**/src/features/notifications/firebaseConfig.ts*", route =>
    route.fulfill(js('export const pushConfigured = true, firebaseConfig = {}, vapidKey = "mock";')));
  await page.route("**/node_modules/.vite/deps/firebase_app.js*", route =>
    route.fulfill(js("export const getApps = () => [], initializeApp = () => ({});")));
  await page.route("**/node_modules/.vite/deps/firebase_messaging.js*", route =>
    route.fulfill(js(`
      let handler;
      export const getMessaging = () => ({}), isSupported = async () => true;
      export const onRegistered = (_, cb) => { handler = cb; return () => { handler = undefined; }; };
      export const register = async () => handler(sessionStorage.getItem("mock-fid") || "fixture-one");
      export const unregister = async () => {};
    `)));
  const requests: string[] = [];
  await page.route("**/api/v1/devices/fid**", route => {
    const action = route.request().url().endsWith("/unregister") ? "remove" : "bind";
    requests.push(`${action}:${route.request().postDataJSON().fid}`);
    return route.fulfill({ json: ok(null) });
  });
  await page.route("**/api/v1/settings/push", route => route.fulfill({ json: ok({}) }));
  await signIn(page);
  await goTo(page, "/settings/notifications");
  await expect(page.getByText("Trình duyệt chưa được cấp quyền thông báo.")).toBeVisible();
  await page.getByRole("button", { name: "Đăng ký thiết bị nhận thông báo" }).click();
  await expect(page.getByText("Đã đăng ký thiết bị.")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem("mock-fid", "fixture-two");
    window.dispatchEvent(new Event("focus"));
  });
  await expect.poll(() => requests).toEqual(["bind:fixture-one", "bind:fixture-two"]);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("mock-permission-revoked"));
    window.dispatchEvent(new Event("focus"));
  });
  await expect.poll(() => requests).toEqual(["bind:fixture-one", "bind:fixture-two", "remove:fixture-two"]);
  await expect(page.getByText(/Trình duyệt đã chặn thông báo/)).toBeVisible();
  const enable = page.getByRole("button", { name: "Đăng ký thiết bị nhận thông báo" });
  await expect(enable).toBeDisabled();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("mock-permission-granted"));
    window.dispatchEvent(new Event("focus"));
  });
  await enable.click();
  await expect(page.getByRole("button", { name: "Gỡ đăng ký thiết bị" })).toBeEnabled();
  await page.route("**/api/v1/auth/logout", route => {
    requests.push("logout");
    return route.fulfill({ json: ok(null) });
  });
  if (page.viewportSize()!.width <= 699) {
    await page.getByRole("button", { name: "Mở điều hướng", exact: true }).click();
    await page.getByRole("dialog", { name: "Điều hướng SNSQB" })
      .getByRole("button", { name: "Đăng xuất", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Thêm tùy chọn" }).click();
    await page.getByRole("menuitem", { name: "Đăng xuất", exact: true }).click();
  }
  await expect(page).toHaveURL("/login");
  expect(requests.slice(-3)).toEqual(["bind:fixture-two", "remove:fixture-two", "logout"]);
  expect(await page.evaluate(() => localStorage.getItem("snsqb.web-push.active"))).toBeNull();

});
