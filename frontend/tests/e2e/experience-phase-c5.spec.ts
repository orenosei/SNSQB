import { expect, ok, signIn, test } from "./fixtures";
import { academicState, installAcademicMock } from "./academic-fixture";
import { goTo } from "./social-fixture";

test("badge ownership comes from the collection and withdrawn access does not reuse the public cache", async ({ page }) => {
  const catalog = [
    { badge_id: 1, name: "Chuỗi học", active: true, criteria: { type: "STREAK", streak_days: 7 } },
    { badge_id: 2, name: "Huy hiệu cũ", active: false },
  ];
  let denied = false;
  await page.route("**/api/v1/badges**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/users/202")) return denied
      ? route.fulfill({ status: 403, json: { code: "1009" } })
      : route.fulfill({ json: ok([{ badge_id: 1, name: "Bộ sưu tập của người khác" }]) });
    if (path.endsWith("/me")) return route.fulfill({ json: ok([catalog[0]]) });
    if (path.endsWith("/1")) return route.fulfill({ json: ok({ ...catalog[0], total_earned_users: 14 }) });
    if (path.endsWith("/2")) return route.fulfill({ status: 404 });
    return route.fulfill({ json: ok(catalog) });
  });
  await signIn(page);
  await goTo(page, "/badges");
  await expect(page.getByRole("article").filter({ hasText: "Chuỗi học" }).getByText("Đã đạt", { exact: true })).toBeVisible();
  const inactive = page.getByRole("article").filter({ hasText: "Huy hiệu cũ" });
  await expect(inactive.getByText("Chưa đạt", { exact: true })).toBeVisible();
  await expect(inactive.getByText("Đã ngừng trao")).toBeVisible();
  await page.getByRole("link", { name: "Chuỗi học" }).click();
  await expect(page.getByText("7 ngày liên tiếp")).toBeVisible();
  await expect(page.getByText("14 người đã nhận")).toBeVisible();
  await goTo(page, "/badges/2");
  await expect(page.getByText("Huy hiệu không còn khả dụng")).toBeVisible();
  await goTo(page, "/users/202/badges");
  await expect(page.getByText("Bộ sưu tập của người khác")).toBeVisible();
  await goTo(page, "/badges?tab=mine");
  await expect(page.getByText("Chuỗi học")).toBeVisible();
  denied = true;
  await goTo(page, "/users/202/badges");
  await expect(page.getByRole("alert")).toContainText("không có quyền truy cập");
  await expect(page.getByText("Bộ sưu tập của người khác")).toHaveCount(0);
});

test("a temporary refresh outage preserves the draft and a manual retry sends it once", async ({ page }) => {
  let sends = 0;
  let refreshes = 0;
  await page.route("**/api/v1/posts", route => {
    sends++;
    expect(route.request().method()).toBe("POST");
    return sends < 3
      ? route.fulfill({ status: 401, json: { code: "TOKEN_INVALID_OR_EXPIRED" } })
      : route.fulfill({ json: ok({ post_id: 700 }) });
  });
  await page.route("**/api/v1/posts/700", route =>
    route.fulfill({ json: ok({ post_id: 700, content: "Nội dung đang soạn" }) }));
  await page.route("**/api/v1/comments?*", route => route.fulfill({ json: ok({ items: [] }) }));
  await page.route("**/api/v1/auth/refresh", route => {
    refreshes++;
    return refreshes === 1
      ? route.fulfill({ status: 502 })
      : route.fulfill({ json: ok({ access_token: "new-access", refresh_token: "new-refresh" }) });
  });
  await signIn(page);
  await goTo(page, "/posts/new");
  const textbox = page.getByRole("textbox", { name: "Nội dung bài viết" });
  await textbox.fill("Nội dung đang soạn");
  const send = page.getByRole("button", { name: "Đăng bài", exact: true });
  await send.click();
  await expect(page.getByRole("alert")).toContainText("Máy chủ tạm thời không khả dụng");
  await expect(page).toHaveURL("/posts/new");
  await expect(textbox).toHaveValue("Nội dung đang soạn");
  expect(sends).toBe(1);
  await send.click();
  await expect(page).toHaveURL("/posts/700");
  expect(sends).toBe(3);
  expect(refreshes).toBe(2);
});

test("offline writes keep the draft without queuing an automatic submission", async ({ page, context }) => {
  let sends = 0;
  await page.route("**/api/v1/posts", route => {
    sends++;
    return route.abort("internetdisconnected");
  });
  await signIn(page);
  await goTo(page, "/posts/new");
  const textbox = page.getByRole("textbox", { name: "Nội dung bài viết" });
  await textbox.fill("Bản nháp khi mất mạng");
  await context.setOffline(true);
  await expect(page.getByText(/Bạn đang ngoại tuyến/)).toBeVisible();
  await page.getByRole("button", { name: "Đăng bài", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Không thể kết nối máy chủ");
  await expect(textbox).toHaveValue("Bản nháp khi mất mạng");
  const beforeReconnect = sends;
  await context.setOffline(false);
  await expect(page.getByText(/Bạn đang ngoại tuyến/)).toHaveCount(0);
  await expect(textbox).toHaveValue("Bản nháp khi mất mạng");
  expect(sends).toBe(beforeReconnect);
});

test("AI dialog stays within short desktop and mobile viewports and Escape restores focus", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "system"));
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await signIn(page);
    await goTo(page, "/lecturer/reviews/70");
    await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
    const trigger = page.getByRole("button", { name: "Tinh chỉnh bằng AI" }).first();
    await trigger.focus();
    await trigger.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Tinh chỉnh câu hỏi bằng AI" });
    await expect(dialog).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const width of [320, 393, 699, 700, 1024, 1440]) {
      await page.setViewportSize({ width, height: 440 });
      await expect.poll(() => dialog.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        return bounds.left >= 0 && bounds.top >= 0 &&
          bounds.right <= innerWidth && bounds.bottom <= innerHeight &&
          node.scrollWidth <= node.clientWidth;
      }), { message: `AI dialog in ${theme} at ${width}px` }).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test("earned badges link from the feed and a denied refresh hides cached activity", async ({ page }) => {
  let denied = false;
  await page.route("**/api/v1/activity-feeds?*", route => {
    if (denied) return route.fulfill({ status: 403, json: { code: "1009" } });
    return route.fulfill({ json: ok({ items: [{
      feed_id: 1, target_type: "BADGE", target_id: 2, action_type: "EARNED_BADGE",
      actor: { full_name: "Thành viên đã đạt huy hiệu" },
    }] }) });
  });
  await page.route("**/api/v1/activity-feeds/new-count?*", route =>
    route.fulfill({ json: ok({ new_count: 0 }) }));
  await signIn(page);
  await goTo(page, "/");
  const badgeLink = page.getByRole("link", { name: /Xem huy hiệu/ });
  await expect(badgeLink).toHaveAttribute("href", "/badges/2");
  denied = true;
  await page.getByRole("button", { name: "Làm mới bảng tin" }).click();
  await expect(page.getByRole("alert")).toContainText("không có quyền truy cập");
  await expect(badgeLink).toHaveCount(0);
  await expect(page.getByText("Thành viên đã đạt huy hiệu")).toHaveCount(0);
});
