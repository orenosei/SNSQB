import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

for (const role of ["STUDENT", "LECTURER"] as const) {
  test(`connections groups, actions and legacy links for ${role}`, async ({ page }, info) => {
    const person = { user_id: 202, full_name: "Trần Nguyễn " + "Tên rất dài ".repeat(7), mutual_friends_count: 2 };
    const incoming = { user_id: 203, full_name: "Mai Anh" };
    const forwarded = "2026-11-19T00:00:00Z|202";
    let accepted = false;
    let unfriended = false;
    let followed = false;
    const calls: string[] = [];
    await page.addInitScript(theme => localStorage.setItem("snsqb.theme", theme), role === "LECTURER" ? "dark" : "light");
    await page.route("**/api/v1/**", route => {
      const url = new URL(route.request().url());
      const path = url.pathname.slice("/api/v1".length);
      const method = route.request().method();
      if (path === "/users/me") return route.fulfill({ json: ok({ ...profile, role }) });
      if (path === "/friendships") {
        const next = url.searchParams.get("cursor");
        if (next) expect(next).toBe(forwarded);
        return route.fulfill({ json: ok({
          items: unfriended ? [] : [person],
          next_cursor: next ? null : forwarded,
        }) });
      }
      if (path === "/friendships/202" && method === "DELETE") {
        unfriended = true;
        return route.fulfill({ json: ok(null) });
      }
      if (path === "/friendships/requests/received") return route.fulfill({ json: ok({
        total_pending: accepted ? 0 : 1,
        items: accepted ? [] : [{ requester: incoming, status: "PENDING", created_at: "2026-11-19T00:00:00Z" }],
      }) });
      if (path === "/friendships/requests/sent") return route.fulfill({ json: ok({ items: [] }) });
      if (path === "/friendships/accept") {
        expect(route.request().postDataJSON()).toEqual({ requester_id: 203 });
        accepted = true;
        return route.fulfill({ json: ok(null) });
      }
      if (path === "/follows/followers") return route.fulfill({ json: ok({ items: [{ ...incoming, following_back: followed }] }) });
      if (path === "/follows/following") return route.fulfill({ json: ok({ items: [] }) });
      if (path === "/follows/203" && method === "POST") {
        followed = true;
        return route.fulfill({ json: ok({ following: true }) });
      }
      if (path === "/blocks") return route.fulfill({ json: ok({ items: [] }) });
      if (path === "/conversations/direct") {
        calls.push(path);
        expect(route.request().postDataJSON()).toEqual({ target_user_id: 202 });
        return route.fulfill({ json: ok({ conversation_id: 7 }) });
      }
      if (path.startsWith("/conversations")) return route.fulfill({ json: ok({ messages: [], items: [] }) });
      return route.fallback();
    });
    await signIn(page);
    await goTo(page, "/friends");
    const groups = page.getByRole("group", { name: "Nhóm kết nối" });
    await expect(groups.getByRole("button")).toHaveCount(3);
    await expect(groups.getByRole("button", { name: "Lời mời 1" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tìm bạn" })).toHaveAttribute("href", "/search?type=USER");
    await expect(page.getByText("2 bạn chung")).toBeVisible();
    await page.getByRole("button", { name: "Xem thêm" }).click();
    await expect(page.getByRole("article")).toHaveCount(1);
    expect(calls).toHaveLength(0);
    if (process.env.SNSQB_CONNECTIONS_SCREENSHOTS)
      await page.screenshot({ path: `/tmp/snsqb-connections-${role}-${info.project.name}.png` });
    await page.getByRole("button", { name: "Nhắn tin" }).click();
    await expect(page).toHaveURL("/chat?id=7");
    expect(calls).toHaveLength(1);
    await page.goBack();
    await page.getByRole("button", { name: /^Tùy chọn:/ }).press("Enter");
    await page.getByRole("menuitem", { name: "Hủy kết bạn" }).click();
    await page.getByRole("dialog", { name: "Hủy kết bạn?" }).getByRole("button", { name: "Hủy kết bạn" }).click();
    await expect(page.getByRole("heading", { name: "Bạn chưa có bạn bè." })).toBeVisible();
    await groups.getByRole("button", { name: "Lời mời 1" }).click();
    await page.getByRole("button", { name: "Chấp nhận" }).click();
    await expect(page.getByRole("heading", { name: "Không có lời mời kết bạn." })).toBeVisible();
    await page.getByRole("button", { name: "Đã gửi" }).click();
    await expect(page).toHaveURL(/tab=sent/);
    await page.goBack();
    await expect(page).toHaveURL(/tab=received/);
    await goTo(page, "/friends?tab=followers");
    await page.getByRole("button", { name: "Theo dõi lại" }).click();
    await expect(page.getByRole("button", { name: "Đang theo dõi", exact: true }).last()).toBeDisabled();
    await page.getByRole("button", { name: "Quản lý kết nối" }).click();
    await page.getByRole("menuitem", { name: "Đã chặn" }).click();
    await expect(page).toHaveURL(/tab=blocked/);
    await expect(page.getByRole("heading", { name: "Bạn chưa chặn người dùng nào." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Quay lại" })).toHaveAttribute("href", "/friends");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
