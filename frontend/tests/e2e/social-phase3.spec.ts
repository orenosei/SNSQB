import { test, expect, ok, signIn, chooseOption } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

test("notification details and reply links retain context when detail is unavailable", async ({ page }) => {
  let reads = 0;
  const items = [
    { notification_id: 88, type: "COMMENT_REPLY", metadata: { source: 22, parent_comment_id: 21 } },
    { notification_id: 89, type: "FRIEND_ACCEPTED", title: "Đã kết bạn", target: { type: "USER", target_id: 202 } },
  ];
  await page.route("**/api/v1/notifications**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/88/read")) {
      reads++;
      Object.assign(items[0], { read_at: "2026-12-19T01:00:00Z" });
      return route.fulfill({ json: ok({ unread_count: 1 }) });
    }
    if (path.endsWith("/88")) return route.fulfill({ status: 404, json: { code: "1012" } });
    if (path.endsWith("/89")) return route.fulfill({ json: ok({ ...items[1], body: "Đã xác nhận lời mời" }) });
    return route.fulfill({ json: ok({ items, unread_count: reads ? 1 : 2 }) });
  });
  await page.route("**/api/v1/comments/22/context", route => route.fulfill({ json: ok([
    { comment_id: 21, target_id: 10, target_type: "POST", content: "Bình luận cha", has_more_replies: true },
    { comment_id: 22, parent_comment_id: 21, target_id: 10, target_type: "POST", content: "Phản hồi đích", has_more_replies: false },
  ]) }));
  await page.route("**/api/v1/comments?*", route => {
    expect(new URL(route.request().url()).searchParams.get("parent_comment_id")).toBe("21");
    return route.fulfill({ json: ok({ items: [
      { comment_id: 22, parent_comment_id: 21, content: "Phản hồi đích", has_more_replies: false },
      { comment_id: 23, parent_comment_id: 21, content: "Phản hồi tải thêm", has_more_replies: false },
    ] }) });
  });
  await signIn(page);
  await goTo(page, "/notifications");
  await page.getByRole("button", { name: "Tùy chọn: Đã kết bạn" }).click();
  await page.getByRole("menuitem", { name: "Chi tiết thông báo" }).click();
  await expect(page.getByText("Đã xác nhận lời mời")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở nội dung liên quan" })).toHaveAttribute("href", "/users/202");
  await page.getByRole("link", { name: "Quay lại" }).click();
  await page.getByRole("button", { name: "Tùy chọn: Có phản hồi bình luận" }).click();
  await page.getByRole("menuitem", { name: "Chi tiết thông báo" }).click();
  await expect(page.getByRole("link", { name: "Mở nội dung liên quan" })).toHaveAttribute("href", "/comments/22");
  await page.getByRole("link", { name: "Quay lại" }).click();
  await page.getByRole("link", { name: "Có phản hồi bình luận", exact: true }).click();
  await expect(page).toHaveURL("/comments/22");
  await expect(page.locator('[aria-current="location"]')).toContainText("Phản hồi đích");
  await expect(page.getByText("Bình luận cha")).toBeVisible();
  await expect(page.getByText("Phản hồi tải thêm")).toBeVisible();
  await expect(page.getByText("Phản hồi đích", { exact: true })).toHaveCount(1);
  await expect.poll(() => reads).toBe(1);
  await page.getByRole("link", { name: "Quay lại" }).click();
  await expect(page.getByRole("button", { name: "Chưa đọc 1" })).toBeVisible();
});

test("missing comment context shows a clear unavailable state", async ({ page }) => {
  await page.route("**/api/v1/comments/32/context", route => route.fulfill({ status: 403, json: { code: "1009" } }));
  await signIn(page);
  await goTo(page, "/comments/32");
  await expect(page.getByRole("alert")).toContainText("không có quyền");
  await expect(page.getByRole("link", { name: "Quay lại" })).toHaveAttribute("href", "/notifications");
});

test("push settings save all social options while excluding social_trial", async ({ page }) => {
  let attempts = 0;
  const settings = { social_trial: true, replies: false, invitations: false, comments: false, acceptances: false };
  await page.route("**/api/v1/settings/push", route => {
    if (route.request().method() === "GET") return route.fulfill({ json: ok(settings) });
    attempts++;
    const payload = route.request().postDataJSON();
    expect(payload).not.toHaveProperty("social_trial");
    expect(payload).toMatchObject({ replies: true, invitations: true, comments: true, acceptances: true });
    if (attempts === 1) return route.fulfill({ status: 500, json: { code: "ERROR" } });
    return route.fulfill({ json: ok({ ...settings, ...payload }) });
  });
  await signIn(page);
  await goTo(page, "/settings/notifications");
  for (const name of ["Phản hồi bình luận", "Lời mời kết bạn", "Bình luận mới", "Lời mời kết bạn được chấp nhận"]) {
    await page.getByRole("switch", { name, exact: true }).press("Space");
  }
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  await expect(page.getByText("Đã lưu cài đặt.")).toBeVisible();
  expect(attempts).toBe(2);
});

test("leaderboard searches with an opaque cursor and anchors in the same subject", async ({ page }) => {
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([{ subject_id: 7, name: "Giải tích" }]) }));
  await page.route("**/api/v1/games/leaderboard**", route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname.endsWith("/search")) {
      expect(Object.fromEntries(searchParams)).toMatchObject({ period: "SUBJECT", subject_id: "7", q: "Nguyễn" });
      const after = searchParams.get("after");
      if (after) expect(after).toBe("page+/=");
      return route.fulfill({ json: ok(after ?
        { entries: [{ user_id: 101, full_name: "Nguyễn Hai" }] } :
        { entries: [{ user_id: 100, full_name: "Nguyễn Một" }], after: "page+/=" }) });
    }
    const anchor = searchParams.get("anchor_user_id");
    const after = searchParams.get("after");
    if (after) {
      expect(after).toBe("99");
      expect(anchor).toBeNull();
      return route.fulfill({ json: ok({ entries: [{ user_id: 102, full_name: "Hạng kế tiếp" }] }) });
    }
    if (anchor) {
      expect(Object.fromEntries(searchParams)).toMatchObject({ period: "SUBJECT", subject_id: "7", anchor_user_id: "101" });
      return route.fulfill({ json: ok({ entries: [{ user_id: 101, full_name: "Nguyễn Hai", rank: 15 }], pagination: { after: 99, has_next: true } }) });
    }
    return route.fulfill({ json: ok({ entries: [] }) });
  });
  await signIn(page);
  await goTo(page, "/rewards?tab=leaderboard");
  await chooseOption(page, "Phạm vi xếp hạng", "Giải tích");
  await expect(page).toHaveURL(/subject=7/);
  const field = page.getByRole("textbox", { name: "Tìm thành viên trong bảng xếp hạng" });
  await field.fill("Nguyễn");
  await page.getByRole("main").getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  await page.getByRole("button", { name: "Xem thêm" }).click();
  await page.getByRole("button", { name: "Định vị Nguyễn Hai" }).click();
  await expect(page).toHaveURL(/subject=7&anchor=101/);
  await expect(page.locator('li[aria-current="location"]')).toContainText("Nguyễn Hai");
  await page.getByRole("button", { name: "Xem thêm" }).click();
  await expect(page.getByText("Hạng kế tiếp")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the feed displays system authors and honor events", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "dark"));
  const state = socialState();
  Object.assign(state.posts.get(10)!, {
    author: { role: "SYSTEM" },
    post_type: "LEADERBOARD_HONOR",
  });
  await installSocialMock(page, state);
  await page.route("**/api/v1/activity-feeds?*", route => route.fulfill({ json: ok({ items: [
    { feed_id: 1, action_type: "LEADERBOARD_HONOR_PUBLISHED", actor: { role: "SYSTEM" } },
    { feed_id: 2, action_type: "LEADERBOARD_HONOR_PUBLISHED", target_type: "POST", target_id: 10 },
  ] }) }));
  await signIn(page);
  await goTo(page, "/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("link", { name: /Xem bảng xếp hạng/ })).toHaveAttribute("href", "/rewards?tab=leaderboard");
  const post = page.getByRole("article", { name: "Bài viết của Hệ thống" });
  await expect(post.getByText("Vinh danh bảng xếp hạng")).toBeVisible();
  await expect(post.getByRole("link", { name: "Hệ thống", exact: true })).toHaveCount(0);
  await expect(post.getByRole("link", { name: "Sửa bài viết" })).toHaveCount(0);
});

test("leaderboard search shows retry and empty results in the semester scope", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/games/leaderboard?*", route => route.fulfill({ json: ok({ entries: [] }) }));
  await page.route("**/api/v1/games/leaderboard/search?*", route => {
    expect(new URL(route.request().url()).searchParams.get("period")).toBe("SEMESTER");
    calls++;
    return calls === 1 ? route.fulfill({ status: 503, json: { code: "ERROR" } }) :
      route.fulfill({ json: ok({ entries: [] }) });
  });
  await signIn(page);
  await goTo(page, "/rewards?tab=leaderboard");
  const field = page.getByRole("textbox", { name: "Tìm thành viên trong bảng xếp hạng" });
  await field.fill("Không có kết quả");
  await field.press("Enter");
  const results = page.getByRole("region", { name: "Kết quả tìm thành viên" });
  await results.getByRole("button", { name: "Thử lại" }).click();
  await expect(results.getByText("Không tìm thấy thành viên trong phạm vi này")).toBeVisible();
  expect(calls).toBe(2);
});

test("separates denied detail, unavailable detail, and a removed destination", async ({ page }) => {
  const notifications = [
    { notification_id: 80, title: "Tóm tắt cũ bị chặn", target: { type: "POST", target_id: 10 } },
    { notification_id: 81, title: "Bài viết liên quan", target: { type: "POST", target_id: 11 } },
  ];
  const reads: string[] = [];
  await page.route("**/api/v1/notifications**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/notifications") {
      reads.push(path);
      return route.fulfill({ json: ok({ items: notifications, unread_count: 2 }) });
    }
    if (path.endsWith("/80")) return route.fulfill({ status: 403, json: { code: "1009" } });
    return route.fulfill({ status: 404, json: { code: "1012" } });
  });
  await page.route("**/api/v1/posts/11", route =>
    route.fulfill({ status: 410 }),
  );
  await signIn(page);
  await goTo(page, "/notifications");
  await page.getByRole("link", { name: "Chi tiết thông báo Tóm tắt cũ bị chặn" }).click();
  await expect(page.getByRole("alert")).toContainText("Bạn không có quyền xem thông báo này");
  await expect(page.getByText("Tóm tắt cũ bị chặn")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mở nội dung liên quan" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Đánh dấu đã đọc" })).toHaveCount(0);

  await goTo(page, "/notifications/999");
  await expect(page.getByRole("alert")).toContainText("Không tìm thấy thông báo hoặc chi tiết không được hỗ trợ");
  await expect(page.getByRole("link", { name: "Quay lại" })).toHaveAttribute("href", "/notifications");
  expect(reads.length).toBeGreaterThan(0);

  await goTo(page, "/notifications/81");
  await expect(page.getByText("Bạn đang xem bản tóm tắt từ danh sách thông báo.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Mở nội dung liên quan" }).click();
  await expect(page.getByRole("alert")).toContainText("Nội dung đã bị gỡ");
  await expect(page.getByRole("link", { name: "Quay lại" })).toHaveAttribute("href", "/notifications/81");
});
