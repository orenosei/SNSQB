import { academicState, installAcademicMock } from "./academic-fixture";
import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

test("submission search keeps the term and sends q without reopening review", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/sessions/my-submissions?**", route => {
    requests.push(new URL(route.request().url()).searchParams.get("q") || "");
    return route.fulfill({ json: ok({ contents: [{ session_id: 7, title: "Phiên B4", status: "REVIEWING" }] }) });
  });
  await signIn(page);
  await goTo(page, "/submissions?status=REVIEWING");
  await page.getByRole("searchbox", { name: "Tìm phiên của mình" }).fill("cấu trúc");
  await page.getByRole("button", { name: "Tìm phiên", exact: true }).click();
  await expect.poll(() => requests).toContain("cấu trúc");
  await expect(page).toHaveURL(/status=REVIEWING.*q=/);
  await expect(page.getByRole("searchbox", { name: "Tìm phiên của mình" })).toHaveValue("cấu trúc");
});

test("review queue sends q and navigates each cursor direction without opening a session", async ({ page }) => {
  const requests: URLSearchParams[] = [];
  let opens = 0;
  await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/games/error-reports**", route => route.fulfill({ json: ok({ items: [] }) }));
  await page.route("**/api/v1/lecturer/course-classes/my-classes**", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/lecturer/sessions/7", route => {
    opens++;
    return route.fulfill({ json: ok({}) });
  });
  await page.route("**/api/v1/lecturer/sessions/reviewable?**", route => {
    const query = new URL(route.request().url()).searchParams;
    requests.push(query);
    return route.fulfill({ json: ok({
      items: [{ session_id: 7, title: "Phiên B4", status: "PENDING" }],
      pagination: { has_next: !query.has("after"), after: 7, has_prev: query.has("after"), before: 8 },
    }) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews");
  await page.getByRole("searchbox", { name: "Tìm phiên duyệt" }).fill("cấu trúc");
  await page.getByRole("button", { name: "Tìm phiên", exact: true }).click();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await page.getByRole("button", { name: "Trang trước" }).click();
  await expect.poll(() => requests.some(query =>
    query.get("before") === "8" && !query.has("after") && query.get("q") === "cấu trúc",
  )).toBe(true);
  await page.getByRole("link", { name: "Bắt đầu duyệt" }).click();
  await expect(page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" })).toBeVisible();
  expect(opens).toBe(0);
});

test("lecturer keeps the edit after a 409 and reloads only on explicit action", async ({ page }) => {
  const state = academicState();
  await installAcademicMock(page, state, "LECTURER");
  let writes = 0;
  await page.route("**/api/v1/lecturer/questions/701", route => {
    if (route.request().method() !== "PUT") return route.fallback();
    writes++;
    return route.fulfill({ status: 409, json: { code: "CONFLICT", message: "Câu hỏi đã thay đổi" } });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews/70");
  await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
  await page.getByRole("button", { name: "Biên tập câu 1", exact: true }).click();
  const draft = page.getByLabel("Nội dung câu hỏi 1", { exact: true });
  await draft.fill("Bản soạn sau xung đột");
  const save = page.getByRole("button", { name: "Lưu câu hỏi", exact: true });
  await save.click();
  const reload = page.getByRole("button", { name: "Tải trạng thái mới và giữ bản soạn" });
  await expect(reload).toBeVisible();
  await expect(save).toBeDisabled();
  expect(state.reviewOpens).toBe(1);
  await reload.click();
  await expect(save).toBeEnabled();
  await expect(draft).toHaveValue("Bản soạn sau xung đột");
  expect(state.reviewOpens).toBe(2);
  expect(writes).toBe(1);
});
