import { test, expect, ok, profile, chooseOption, signIn } from "./fixtures";
import { goTo } from "./social-fixture";
import { academicState, installAcademicMock, openMockReview } from "./academic-fixture";

test("lecturer filters error reports and pages by server has_more", async ({ page }) => {
  await page.route("**/api/v1/users/me", route =>
    route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/lecturer/**", route =>
    route.fulfill({ json: ok(route.request().url().includes("my-classes") ?
      [{ course_class_id: 7, class_code: "L07", subject_name: "Cơ sở dữ liệu" }] : { items: [] }) }));
  const received: URLSearchParams[] = [];
  await page.route("**/api/v1/games/error-reports**", route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/counts")) return route.fulfill({ json: ok({ pending: 4, confirmed: 2, rejected: 0 }) });
    received.push(url.searchParams);
    const first = url.searchParams.get("page") === "0";
    return route.fulfill({ json: ok({
      items: first ? [{ question_id: 42, content: "Khóa chính có tính chất gì?", report_count: 2 }] : [],
      has_more: first,
    }) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews");
  await page.getByRole("button", { name: "Báo lỗi chờ duyệt" }).click();
  await chooseOption(page, "Trạng thái báo lỗi", "Đã xác nhận · 2");
  await chooseOption(page, "Lớp của phiếu báo lỗi", "L07 · Cơ sở dữ liệu");
  const search = page.getByRole("textbox", { name: "Tìm câu hỏi bị báo lỗi" });
  await search.fill("  khóa chính  ");
  await search.press("Enter");
  await expect.poll(() => Object.fromEntries(received.at(-1) ?? [])).toMatchObject({
    status: "CONFIRMED", class_id: "7", q: "khóa chính", page: "0",
  });
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.getByText("Không có câu hỏi khớp bộ lọc")).toBeVisible();
  await expect(page.getByRole("button", { name: "Trang sau" })).toBeDisabled();
  await page.getByRole("button", { name: "Trang trước" }).click();
  await expect(page.getByText("Khóa chính có tính chất gì?")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("personal report history shows processing status without showing a decision", async ({ page }) => {
  await page.route("**/api/v1/games/error-reports/mine?*", route => {
    const first = new URL(route.request().url()).searchParams.get("page") === "0";
    return route.fulfill({ json: ok({
      items: [{ question_id: first ? 42 : 43, description: first ? "Lời giải thiếu bước" : "Thiếu phương án", reviewed: first }],
      has_more: first,
    }) });
  });
  await signIn(page);
  await goTo(page, "/rewards?tab=error-reports");
  await expect(page.getByText("Lời giải thiếu bước")).toBeVisible();
  await expect(page.getByText("Đã xử lý")).toBeVisible();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.getByText("Thiếu phương án")).toBeVisible();
  await expect(page.getByText("Chờ xử lý")).toBeVisible();
  await expect(page.getByText("Đã xác nhận")).toHaveCount(0);
});

for (const action of ["WITHDRAW", "REQUEST_REVIEW"] as const) {
  test(`lecturer resolves a bank conflict separately · ${action}`, async ({ page }) => {
    const theme = action === "WITHDRAW" ? "light" : "dark";
    await page.addInitScript(value => localStorage.setItem("snsqb.theme", value), theme);
    const state = academicState();
    await installAcademicMock(page, state, "LECTURER");
    let resolved = false;
    await page.route("**/duplicate-matches**", route => {
      if (route.request().method() === "POST") {
        expect(route.request().url()).toMatch(/\/lecturer\/sessions\/70\/questions\/701\/duplicate-matches\/501\/resolve$/);
        expect(route.request().postDataJSON()).toEqual({ action, reason: "Đã đối chiếu đáp án" });
        resolved = true;
        return route.fulfill({ json: ok(null) });
      }
      return route.fulfill({ json: ok([{
        question_id: 501, content: "Câu trong ngân hàng", bank_action: action,
        withdrawn: resolved && action === "WITHDRAW", review_requested: resolved && action === "REQUEST_REVIEW",
      }, { question_id: 502, content: "Câu chỉ được xem" }]) });
    });
    await signIn(page);
    await openMockReview(page);
    await page.getByRole("button", { name: "Xem đối sánh" }).first().click();
    const comparison = page.getByRole("dialog", { name: "Đối sánh câu hỏi" });
    const firstMatch = comparison.getByRole("tab", { name: "#501" });
    const secondMatch = comparison.getByRole("tab", { name: "#502" });
    await firstMatch.focus();
    await firstMatch.press("ArrowRight");
    await expect(comparison.getByText("Câu chỉ được xem")).toBeVisible();
    await expect(secondMatch).toBeFocused();
    await secondMatch.press("ArrowLeft");
    await expect(firstMatch).toBeFocused();
    await expect(comparison.getByText("Câu trong ngân hàng")).toBeVisible();
    const trigger = action === "WITHDRAW" ? "Thu hồi câu ngân hàng" : "Đề nghị xem xét câu ngân hàng";
    await expect(page.getByRole("button", { name: trigger })).toHaveCount(1);
    await page.getByRole("button", { name: trigger }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const dialog = page.getByRole("dialog");
    const submit = dialog.getByRole("button", { name: action === "WITHDRAW" ? "Xác nhận thu hồi" : "Xác nhận gửi đề nghị" });
    await expect(submit).toBeDisabled();
    await dialog.getByRole("textbox", { name: "Lý do xử lý" }).fill("  Đã đối chiếu đáp án  ");
    await submit.click();
    await expect(page.getByText(action === "WITHDRAW" ? "Đã thu hồi khỏi ngân hàng" : "Đã gửi đề nghị xem xét")).toBeVisible();
    await expect(page.getByRole("button", { name: trigger })).toHaveCount(0);
    expect(state.reviewOpens).toBe(1);
    expect(state.operations.some(operation => operation.includes("/sessions/approve") || operation.includes("/sessions/reject"))).toBe(false);
  });
}

test("lecturer creates and updates a course topic using the latest version", async ({ page }) => {
  await page.route("**/api/v1/users/me", route =>
    route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/subjects", route =>
    route.fulfill({ json: ok([{ subject_id: 10, code: "DB", name: "Cơ sở dữ liệu" }]) }));
  let topic: { id: number; name: string; active: boolean; version: number } | undefined;
  await page.route("**/api/v1/lecturer/subjects/10/topics**", route => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ name: "Chỉ mục", active: true });
      topic = { id: 5, name: "Chỉ mục", active: true, version: 0 };
      return route.fulfill({ json: ok(topic) });
    }
    if (route.request().method() === "PUT") {
      expect(route.request().url()).toMatch(/\/topics\/5$/);
      expect(route.request().postDataJSON()).toEqual({ name: "Chỉ mục B-tree", active: true, version: 0 });
      topic = { id: 5, name: "Chỉ mục B-tree", active: true, version: 1 };
      return route.fulfill({ json: ok(topic) });
    }
    return route.fulfill({ json: ok(topic ? [topic] : []) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/topics");
  await chooseOption(page, "Môn học", /Cơ sở dữ liệu/);
  await page.getByRole("textbox", { name: "Tên chủ đề mới" }).fill("Chỉ mục");
  await page.getByRole("button", { name: "Tạo chủ đề" }).click();
  const name = page.getByRole("textbox", { name: "Tên chủ đề", exact: true });
  await expect(name).toHaveValue("Chỉ mục");
  await name.fill("Chỉ mục B-tree");
  await page.getByRole("button", { name: "Lưu chủ đề" }).click();
  await expect.poll(() => topic?.version).toBe(1);
  await expect(name).toHaveValue("Chỉ mục B-tree");
});

test("closing a changed class form asks before discarding and Escape keeps the draft", async ({ page }) => {
  await page.route("**/api/v1/users/me", route =>
    route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/subjects", route =>
    route.fulfill({ json: ok([{ subject_id: 10, code: "DB", name: "Cơ sở dữ liệu" }]) }));
  let writes = 0;
  await page.route("**/api/v1/lecturer/**", route => {
    if (route.request().method() !== "GET") writes++;
    return route.fulfill({ json: ok([]) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/course-classes");
  await page.locator(".x-sticky-header").getByRole("button", { name: "Tạo lớp học phần" }).click();
  const editor = page.getByRole("dialog", { name: "Tạo lớp học phần" });
  const code = editor.getByRole("textbox", { name: "Mã lớp học phần" });
  await code.fill("LỚP-NHÁP");
  await editor.getByRole("button", { name: "Đóng hộp thoại" }).click();
  const confirm = page.getByRole("dialog", { name: "Bỏ thay đổi chưa lưu?" });
  await expect(confirm.getByRole("button", { name: "Tiếp tục chỉnh sửa" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(code).toHaveValue("LỚP-NHÁP");
  await editor.getByRole("button", { name: "Hủy", exact: true }).click();
  await confirm.getByRole("button", { name: "Bỏ thay đổi" }).click();
  await expect(editor).toHaveCount(0);
  expect(writes).toBe(0);
});
