import { chooseOption, expect, ok, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

const members = [
  { user_id: 21, rank: 1, full_name: "Nguyễn Minh Anh", total_points: 28.5 },
  { user_id: 22, rank: 2, full_name: "Trần Hoàng Phương Thảo tên dài để kiểm tra", total_points: 19.5 },
  { user_id: 23, rank: 3, full_name: "Lê Quốc Bảo", total_points: 15 },
  ...Array.from({ length: 16 }, (_, index) => ({
    user_id: 30 + index, rank: index + 4, full_name: `Thành viên ${index + 4}`, total_points: 14 - index * .5,
  })),
  { user_id: 101, rank: 22, full_name: "Sinh viên kiểm thử", total_points: 0, is_current_user: true },
];

test("classic leaderboard preserves ranks and fits six viewports", async ({ page }, info) => {
  test.skip(info.project.name !== "ui-desktop", "This test switches viewport and theme explicitly.");
  const errors: Error[] = [];
  page.on("pageerror", error => errors.push(error));
  let fail = false;
  let onlyTop = false;
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([{ subject_id: 7, name: "Giải tích" }]) }));
  await page.route("**/api/v1/games/leaderboard?*", route => {
    if (fail) return route.fulfill({ status: 500, json: { message: "Test error" } });
    const subject = new URL(route.request().url()).searchParams.has("subject_id");
    return route.fulfill({ json: ok(subject ? { entries: [] } : {
      entries: onlyTop ? members.slice(0, 1) : members, my_rank: { rank: 22, total_points: 0 },
    }) });
  });
  await page.route("**/api/v1/games/leaderboard/search?*", route => {
    const keyword = new URL(route.request().url()).searchParams.get("q");
    return route.fulfill({ json: ok({ entries: keyword === "Bảo" ? [members[2]] : [] }) });
  });
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "light"));
  await signIn(page);
  await goTo(page, "/rewards?tab=leaderboard");
  const table = page.getByRole("table", { name: "Bảng xếp hạng" });
  const podium = page.getByRole("region", { name: "Top 3 học kỳ" });
  await expect(podium.locator("[data-place]")).toHaveCount(3);
  expect(await podium.locator("[data-place]").evaluateAll(items => items.map(item => item.getAttribute("data-place")))).toEqual(["2", "1", "3"]);
  await expect(table.getByRole("row").nth(1)).toContainText("28,5");
  const topRow = table.getByRole("row").nth(1);
  await topRow.scrollIntoViewIfNeeded();
  const initialRow = await topRow.boundingBox();
  await topRow.getByRole("link").hover();
  expect(await topRow.boundingBox()).toEqual(initialRow);
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    if (width === 390) await page.locator("html").evaluate(html => html.setAttribute("data-theme", "dark"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const podiumBottom = (await podium.boundingBox())!;
    for (const base of await podium.locator(".reward-podium-base").all()) {
      const bounds = (await base.boundingBox())!;
      expect(bounds.y + bounds.height).toBeLessThan(podiumBottom.y + podiumBottom.height);
    }
    if (width === 1440 || width === 390) await page.screenshot({ path: `/tmp/snsqb-leaderboard-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const current = table.getByRole("row").filter({ hasText: "Sinh viên kiểm thử" });
  await page.getByRole("button", { name: "Đến vị trí của tôi" }).click();
  await expect(current).toBeFocused();
  await expect.poll(async () => (await current.boundingBox())!.y).toBeGreaterThan(100);
  const input = page.getByRole("searchbox", { name: "Tìm thành viên trong bảng xếp hạng" });
  await input.fill("Bảo");
  await input.press("Enter");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("row").last()).toContainText("#3");
  await expect(podium).toBeVisible();
  await expect(page.getByRole("button", { name: "Đến vị trí của tôi" })).toHaveCount(0);
  await page.getByRole("button", { name: "Định vị Lê Quốc Bảo" }).click();
  await expect(page).toHaveURL(/anchor=23/);
  await expect(table.getByRole("row", { name: /Lê Quốc Bảo/ })).toBeFocused();
  await page.getByRole("button", { name: "Về đầu bảng xếp hạng" }).click();
  await input.fill("Không tồn tại");
  await input.press("Enter");
  await expect(page.getByText("Không tìm thấy thành viên trong phạm vi này")).toBeVisible();
  await page.getByRole("button", { name: "Xóa tìm kiếm" }).click();
  await expect(current).toHaveAttribute("data-current-user", "true");
  await chooseOption(page, "Phạm vi xếp hạng", "Theo môn học");
  await chooseOption(page, "Môn học xếp hạng", "Giải tích");
  await expect(page.getByText("Chưa có dữ liệu xếp hạng", { exact: true })).toBeVisible();
  await expect(podium).toHaveCount(0);
  await expect(page.getByText("Chưa có thứ hạng", { exact: true })).toBeVisible();

  onlyTop = true;
  await page.goto("/login");
  await signIn(page);
  await goTo(page, "/rewards?tab=leaderboard");
  await expect(podium.locator("[data-place]")).toHaveCount(1);
  await expect(table.getByRole("link", { name: "Nguyễn Minh Anh" })).toHaveAttribute("href", "/users/21");
  fail = true;
  await page.goto("/login");
  await signIn(page);
  await goTo(page, "/rewards?tab=leaderboard");
  await expect(page.getByRole("button", { name: /Thử lại/ })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: /Thử lại/ }).click();
  await expect(table).toBeVisible();
  expect(errors).toEqual([]);
});
