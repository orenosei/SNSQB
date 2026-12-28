import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, ok, signIn, test } from "./fixtures";
import { academicSubjects } from "./academic-fixture";
import { goTo, installSocialMock, socialState } from "./social-fixture";

const routes = [
  ["/", "Trang chủ", "social", "home"],
  ["/search", "Khám phá", "workspace", "explore"],
  ["/practice-catalog", "Học tập", "workspace", "learning"],
  ["/notifications", "Thông báo", "social", "notifications"],
  ["/chat", "Tin nhắn", "split-pane", "messages"],
  ["/friends", "Kết nối", "social", "connections"],
  ["/rewards", "Thành tích", "workspace", "rewards"],
  ["/me", "Hồ sơ", "social", "profile"],
] as const;

test("main routes keep one header and navigation geometry across layouts", async ({ page }, info) => {
  test.setTimeout(90000);
  await installSocialMock(page, socialState());
  const reads: Record<string, unknown> = {
    "/subjects": academicSubjects,
    "/sessions/my-enrolled-course-classes": [{ course_class_id: 100, subject_id: 10, subject_name: "Hệ điều hành" }],
    "/sessions/practice-catalog": {
      contents: [{ session_id: 50, subject_id: 10, subject_name: "Hệ điều hành", title: "Ôn tập lập lịch", question_counts: 12 }],
    },
    "/conversations": { items: [] },
    "/conversations/group/invitations": { items: [] },
    "/conversations/presence": [],
    "/games/check-in": { current_streak: 2, has_checked_in_today: false },
    "/games/leaderboard": { entries: [], my_rank: { rank: 3, total_points: 75 } },
    "/badges/me": [],
    "/cosmetics/shop": { user_points: 42 },
    "/notifications": {
      unread_count: 1,
      items: [{
        notification_id: 1,
        title: "Trần Hoàng Nam đã bình luận về bài viết của bạn.",
        body: "Cảm ơn bạn đã chia sẻ tài liệu.",
        type: "NEW_COMMENT",
        created_at: new Date().toISOString(),
        actor: { full_name: "Trần Hoàng Nam", user_id: 202 },
        target: { type: "POST", target_id: 10 },
      }],
    },
  };
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname.slice("/api/v1".length);
    if (route.request().method() === "GET" && Object.hasOwn(reads, path))
      return route.fulfill({ json: ok(reads[path]) });
    return route.fallback();
  });
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "system"));
  const desktop = info.project.name === "ui-desktop";
  const viewport = desktop ? { width: 1440, height: 900 } : { width: 390, height: 844 };
  const screenshots = process.env.SNSQB_CONSISTENCY_SCREENSHOTS;
  if (screenshots) await mkdir(screenshots, { recursive: true });

  const shell = page.locator(".x-shell");
  const logo = page.getByRole("link", { name: "SNSQB — Trang chủ" });
  const nav = page.getByRole("navigation", { name: "Menu điều hướng" });
  await page.setViewportSize(viewport);
  await signIn(page);
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    let titlePoint: { x: number; y: number } | undefined;
    let shellLogo: Awaited<ReturnType<typeof logo.boundingBox>> | undefined;
    for (const [path, title, layout, name] of routes) {
      await goTo(page, path);
      const heading = page.getByRole("main").getByRole("heading", { level: 1, name: title, exact: true });
      await expect(heading).toBeVisible();
      await expect(shell).toHaveAttribute("data-layout", layout);
      if (["home", "notifications", "connections", "profile"].includes(name)) {
        const rail = page.locator(".x-right-rail");
        if (desktop) {
          await expect(rail.getByRole("heading", { name: "Môn học của bạn" })).toBeVisible();
          await expect(rail.getByRole("heading", { name: "Bảng vàng học kỳ" })).toBeVisible();
          await expect(rail.getByRole("link", { name: "Hệ điều hành" })).toHaveAttribute("href", "/practice-catalog?subject=10");
          await expect(rail.getByRole("link", { name: "Xem bảng xếp hạng" })).toHaveAttribute("href", "/rewards?tab=leaderboard");
        } else {
          await expect(rail).toBeHidden();
        }
      }
      await expect(heading).toHaveCSS("font-size", "26px");
      await expect(heading).toHaveCSS("font-weight", "700");
      const row = heading.locator("xpath=ancestor::*[contains(@class, 'x-sticky-header-row')]");
      await expect(row).toHaveCSS("height", "64px");
      const point = await heading.boundingBox();
      expect(point).not.toBeNull();
      titlePoint ??= { x: point!.x, y: point!.y };
      expect(Math.abs(point!.x - titlePoint.x), path).toBeLessThan(1);
      expect(Math.abs(point!.y - titlePoint.y), path).toBeLessThan(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path)
        .toBeLessThanOrEqual(1);
      if (desktop) {
        shellLogo ??= await logo.boundingBox();
        expect(await logo.boundingBox()).toEqual(shellLogo);
        const link = nav.locator(".x-nav-item-active").first();
        await expect(link).toBeVisible();
        const background = await link.evaluate(el => getComputedStyle(el).getPropertyValue("--x-nav-active").trim());
        await expect(link).toHaveCSS("background-color", background);
        await link.hover();
        await expect(link).toHaveCSS("background-color", background);
        await page.mouse.move(0, 0);
      }
      const primary = page.locator("#main-content .x-tabs:not(.x-tabs-pill, .x-tabs-segmented)").first();
      if (["home", "explore", "learning", "connections", "rewards", "profile"].includes(name)) {
        const selected = primary.locator(".x-tab-active");
        await expect(selected).toHaveCSS("height", "48px");
        await expect(selected.locator(".x-tab-indicator")).toHaveCSS("height", "3px");
      }
      if (screenshots) {
        if (name === "explore") await expect(page.getByText("Ôn tập lập lịch")).toBeVisible();
        if (name === "notifications") await expect(page.getByText("Cảm ơn bạn đã chia sẻ tài liệu.")).toBeVisible();
        await page.screenshot({ path: join(screenshots, `${info.project.name}-${theme}-${name}.png`), animations: "disabled" });
      }
    }
  }
  if (desktop) {
    await page.setViewportSize({ width: 820, height: 950 });
    for (const [path, title] of routes) {
      await goTo(page, path);
      await expect(page.getByRole("main").getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path)
        .toBeLessThanOrEqual(1);
    }
  }
});
