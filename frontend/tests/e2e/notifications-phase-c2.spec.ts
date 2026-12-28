import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

async function mockStudentRail(page: import("@playwright/test").Page) {
  await page.route("**/api/v1/sessions/my-enrolled-course-classes**", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/games/leaderboard?*", route => route.fulfill({ json: ok({ entries: [] }) }));
}

test.beforeEach(async ({ page }) => mockStudentRail(page));

test("post notification opens the post directly and marks it as read", async ({ page }) => {
  const state = socialState();
  await installSocialMock(page, state);
  await mockStudentRail(page);
  const author = { user_id: 202, full_name: "Trần Hoàng Nam" };
  const root = { comment_id: 50, target_type: "POST", target_id: 10, content: "Bình luận gốc", author } as const;
  state.comments.set(50, root);
  await page.route("**/api/v1/comments/55/context", route => route.fulfill({ json: ok([
    root, { ...root, comment_id: 55, parent_comment_id: 50, content: "Phản hồi đích" },
  ]) }));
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
  await expect(page).toHaveURL("/posts/10?comment=55");
  await expect(page.locator('[aria-current="location"]')).toContainText("Phản hồi đích");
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
  await expect(page.getByRole("button", { name: "Chưa đọc 2" })).toBeVisible();
  await page.getByRole("button", { name: "Xem thêm" }).click();
  await expect(page.getByText("Thông báo trang sau")).toBeVisible();
  await expect(page.getByText("Thông báo xuất hiện ở hai trang")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Xem thêm" })).toHaveCount(0);
  await page.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }).click();
  await page.getByRole("button", { name: /^Chưa đọc/ }).click();
  await expect(page.getByText("Bạn đã đọc tất cả thông báo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Chưa đọc 2" })).toHaveCount(0);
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
    await page.getByRole("button", { name: "Tùy chọn tài khoản" }).click();
    await page.getByRole("menuitem", { name: "Đăng xuất", exact: true }).click();
  }
  await expect(page).toHaveURL("/login");
  expect(requests.slice(-3)).toEqual(["bind:fixture-two", "remove:fixture-two", "logout"]);
  expect(await page.evaluate(() => localStorage.getItem("snsqb.web-push.active"))).toBeNull();

});

for (const role of ["STUDENT", "LECTURER"] as const) {
  test(`${role} can filter and mark notifications without losing the unread count on failure`, async ({ page }, info) => {
    if (role === "LECTURER") await page.addInitScript(() => localStorage.setItem("snsqb.theme", "dark"));
    let markAttempts = 0;
    let read = false;
    await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role }) }));
    await page.route("**/api/v1/notifications/82/read", route => {
      markAttempts++;
      if (markAttempts === 1)
        return route.fulfill({ status: 500, json: { message: "Không thể đánh dấu đã đọc." } });
      read = true;
      return route.fulfill({ json: ok({ unread_count: 0 }) });
    });
    await page.route("**/api/v1/notifications?*", route => {
      const after = new URL(route.request().url()).searchParams.get("after");
      const now = Date.now();
      const items = after ? [{
        notification_id: 79, title: "Bộ câu hỏi Công nghệ Web đã được duyệt.", type: "QUESTION_APPROVED",
        created_at: new Date(now - 2 * 86400000).toISOString(), read_at: new Date(now).toISOString(),
      }] : [
        { notification_id: 82, type: "NEW_COMMENT", title: "Đào Thái Hoàng đã bình luận về bài viết của bạn.",
          actor: { full_name: "Đào Thái Hoàng" }, body: "Cảm ơn bạn đã chia sẻ tài liệu nhé!",
          created_at: new Date(now - 20000).toISOString(), read_at: read ? new Date(now).toISOString() : null,
          target: { type: "POST", target_id: 10 } },
        { notification_id: 81, type: "COMMENT_REPLY", title: "Bằng Cổ Tay đã trả lời bình luận của bạn.",
          actor: { full_name: "Bằng Cổ Tay" }, created_at: new Date(now - 86400000).toISOString(),
          read_at: new Date(now).toISOString() },
        { notification_id: 80, type: "EARNED_BADGE", title: "Bạn đã nhận được huy hiệu Người đóng góp tích cực.",
          created_at: new Date(now - 3 * 86400000).toISOString(), read_at: new Date(now).toISOString() },
      ];
      return route.fulfill({ json: ok({ items, unread_count: read ? 0 : 1,
        pagination: { after: 80, has_next: !after } }) });
    });
    await signIn(page);
    await goTo(page, "/notifications");

    const unread = page.getByRole("button", { name: "Chưa đọc 1" });
    await expect(unread).toBeVisible();
    await expect(page.getByText("Cảm ơn bạn đã chia sẻ tài liệu nhé!")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hôm qua" })).toBeVisible();

    if (process.env.SNSQB_NOTIFICATION_SCREENSHOTS) {
      await page.mouse.move(0, 0);
      await page.screenshot({ animations: "disabled", path: `/tmp/snsqb-notifications-${role}-${info.project.name}.png` });
    }
    const options = page.getByRole("button", { name: /^Tùy chọn: Đào Thái Hoàng/ });
    const notification = page.getByRole("link", { name: /^Đào Thái Hoàng đã bình luận/ });
    const dot = notification.locator(".notification-dot");
    await expect(dot).toBeVisible();
    if (info.project.name === "ui-desktop") {
      await page.mouse.move(0, 0);
      await expect(options).toHaveCSS("opacity", "0");
      const before = await notification.boundingBox();
      await notification.hover();
      await expect(options).toHaveCSS("opacity", "1");
      expect(await notification.boundingBox()).toEqual(before);
      await page.mouse.move(0, 0);
      await options.focus();
      await expect(options).toHaveCSS("opacity", "1");
    } else {
      await expect(options).toHaveCSS("opacity", "1");
    }
    await page.getByRole("button", { name: "Học tập" }).click();
    const more = page.getByRole("button", { name: "Xem thêm" });
    if (await more.isVisible()) await more.click();
    await expect(page.getByText("Bộ câu hỏi Công nghệ Web đã được duyệt.")).toBeVisible();
    await expect(page.getByText("Cảm ơn bạn đã chia sẻ tài liệu nhé!")).toHaveCount(0);
    await page.getByRole("button", { name: "Tương tác" }).click();
    await expect(page.getByText("Cảm ơn bạn đã chia sẻ tài liệu nhé!")).toBeVisible();
    await unread.click();
    await options.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Đánh dấu đã đọc" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(options).toBeFocused();
    await options.click();
    await page.getByRole("menuitem", { name: "Đánh dấu đã đọc" }).click();
    await expect.poll(() => markAttempts).toBe(1);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(unread).toBeVisible();
    await options.click();
    await page.getByRole("menuitem", { name: "Đánh dấu đã đọc" }).click();
    await expect(page.getByText("Bạn đã đọc tất cả thông báo.")).toBeVisible();
    await expect(unread).toHaveCount(0);
    await expect(page.locator('a[href="/notifications"] .x-nav-badge')).toHaveCount(0);
  });
}

test("notification list offers retry and distinguishes an empty inbox", async ({ page }) => {
  let recover = false;
  await signIn(page);
  await page.route("**/api/v1/notifications?*", route => route.fulfill(recover
    ? { json: ok({ items: [], unread_count: 0, pagination: { has_next: false } }) }
    : { status: 503, json: { message: "Chưa thể tải thông báo." } }));
  await goTo(page, "/notifications");
  const retry = page.getByRole("button", { name: "Thử lại" });
  await expect(retry).toBeVisible();
  await expect(page.getByText("Không có thông báo.")).toHaveCount(0);
  recover = true;
  await retry.click();
  await expect(page.getByText("Không có thông báo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đánh dấu tất cả đã đọc" })).toBeDisabled();
});
