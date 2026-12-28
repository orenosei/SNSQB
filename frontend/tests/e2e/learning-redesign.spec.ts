import type { Page } from "@playwright/test";
import { academicState, installAcademicMock } from "./academic-fixture";
import { chooseOption, expect, ok, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

const set = {
  session_id: 50, session_code: "IT3070_demo_50", title: "Ôn tập bộ lập lịch CPU",
  subject_name: "Hệ điều hành", question_counts: 2, content: "Ôn tập tiến trình và lập lịch.",
};

async function setup(page: Page, dark: boolean) {
  const state = academicState();
  await installAcademicMock(page, state);
  await page.addInitScript(mode => localStorage.setItem("snsqb.theme", mode), dark ? "dark" : "light");
  await page.route("**/api/v1/sessions/practice-catalog?*", route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has("q")) return route.fulfill({ json: ok({ contents: [] }) });
    return route.fulfill({ json: ok(params.has("after")
      ? { contents: [{ ...set, session_id: 61, title: "Bộ luyện tập trang hai" }] }
      : { contents: [set], pagination: { after: 50, has_next: true } }) });
  });
  await page.route("**/api/v1/comments?*", route => route.fulfill({ json: ok({ items: [] }) }));
  await signIn(page);
  return state;
}

test("catalog is the main entry point while legacy search and practice still work", async ({ page }, info) => {
  const state = await setup(page, info.project.name === "ui-mobile");
  await goTo(page, "/practice-catalog");
  await expect(page.getByRole("link", { name: "Tìm thêm bộ câu hỏi" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: set.title })).toBeVisible();
  await expect(page.getByText("Mã bộ", { exact: true })).toHaveCount(0);
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-catalog-${info.project.name}.png` });
  const create = page.getByRole("link", { name: "Tạo bộ câu hỏi" });
  const tabs = page.getByRole("navigation", { name: "Không gian học tập" });
  const createPosition = await create.boundingBox();
  await tabs.getByRole("link", { name: "Đóng góp của tôi" }).click();
  await expect(page.getByRole("link", { name: "Báo lỗi của tôi" })).toBeVisible();
  await chooseOption(page, "Trạng thái", "Chờ duyệt");
  await expect(page).toHaveURL("/submissions?status=PENDING");
  expect(await create.boundingBox()).toEqual(createPosition);
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-contributions-${info.project.name}.png` });
  await tabs.getByRole("link", { name: "Luyện tập" }).click();
  const pagination = page.getByRole("navigation", { name: "Phân trang học liệu" });
  await pagination.getByRole("button", { name: "Sau" }).click();
  await expect(page.getByRole("heading", { name: "Bộ luyện tập trang hai" })).toBeVisible();
  await expect(page.getByRole("heading", { name: set.title })).toHaveCount(0);
  await pagination.getByRole("button", { name: "Trước" }).click();
  await expect(page.getByRole("heading", { name: set.title })).toBeVisible();
  await expect(page.getByRole("link", { name: /Tìm bộ trong ngân hàng|Tìm bộ câu hỏi trên SNSQB/ })).toHaveCount(0);
  await goTo(page, "/question-bank?type=SESSION");
  await expect(page.getByRole("heading", { name: set.title })).toBeVisible();
  await page.getByRole("link", { name: "Về kho luyện tập" }).click();
  await expect(page).toHaveURL("/practice-catalog");
  await goTo(page, "/practice-catalog?q=CPU");
  await page.getByRole("link", { name: "Tìm bộ câu hỏi trên SNSQB" }).click();
  await expect(page).toHaveURL("/question-bank?type=SESSION&query=CPU");
  await page.getByRole("link", { name: "Về kho luyện tập" }).click();
  await expect(page).toHaveURL("/practice-catalog?q=CPU");
  await goTo(page, "/practice-catalog");
  await expect(page.getByRole("link", { name: "Câu hỏi lẻ" })).toHaveCount(0);
  await goTo(page, "/question-bank?type=QUESTION");
  await expect(page).toHaveURL("/question-bank?type=QUESTION");
  await expect(page.getByRole("button", { name: "Bộ lập lịch CPU làm nhiệm vụ gì?" })).toBeVisible();
  await page.getByRole("button", { name: "Bộ lập lịch CPU làm nhiệm vụ gì?" }).click();
  await expect(page.getByText("Bộ lập lịch CPU làm nhiệm vụ gì?", { exact: true })).toBeVisible();
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-question-${info.project.name}.png` });

  await goTo(page, "/practice/50");
  await expect(page.getByText("Mã bộ và câu hỏi", { exact: true })).toHaveCount(0);
  const choices = page.getByRole("form", { name: "Trả lời câu hỏi" }).getByRole("checkbox");
  const submit = page.getByRole("button", { name: "Gửi đáp án", exact: true });
  await expect(submit).toBeDisabled();
  await expect(page.getByText("Giải thích học thuật cho câu 501.")).toHaveCount(0);
  await choices.nth(1).click();
  const selectedRow = page.locator(".learning-practice-question .practice-choice[data-selected]");
  await expect(selectedRow).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Shift+Tab");
  await expect(choices.first()).toBeFocused();
  await expect(choices.first()).toHaveCSS("outline-width", "0px");
  await expect(page.locator(".learning-practice-question .practice-choice").first()).toHaveCSS("outline-width", "2px");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText("Chưa chính xác.", { exact: true })).toBeVisible();
  await expect(page.getByText("Giải thích học thuật cho câu 501.")).toBeVisible();
  await expect(choices).toHaveCount(0);
  await expect(page.locator(".learning-practice-question .practice-choice[data-practice-state=incorrect]")).toHaveCount(1);
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.getByText("Kết quả hiện tại · Còn 1 câu chưa trả lời")).toBeVisible();
  await expect(page.locator(".learning-practice-results .practice-choice[data-practice-state=correct]")).toHaveCount(1);
  await expect(page.locator(".learning-practice-results .practice-choice[data-practice-state=incorrect]")).toHaveCount(1);
  await expect(page.locator(".learning-practice-results").getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Trở lại câu hỏi" }).click();
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-practice-${info.project.name}.png` });
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await choices.first().check();
  await choices.nth(2).check();
  await submit.click();
  await expect(page.getByText("Chính xác!", { exact: true })).toBeVisible();
  expect(state.answers.get("101:502")).toEqual(["A", "C"]);
  await page.getByRole("button", { name: "Xem kết quả" }).click();
  await expect(page.getByRole("heading", { name: "Kết quả luyện tập" })).toBeVisible();
  await expect(page.getByText("Đã trả lời", { exact: true })).toBeVisible();
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-results-${info.project.name}.png` });

  await page.getByRole("button", { name: "Xem lại câu 1" }).click();
  await page.getByRole("button", { name: "Mở đánh giá và thảo luận" }).click();
  const rate = page.getByRole("button", { name: "Gửi đánh giá" });
  await expect(rate).toBeDisabled();
  await page.getByRole("tab", { name: "Thảo luận" }).click();
  await expect(page.getByRole("tabpanel", { name: "Thảo luận" })).toBeVisible();
  await page.getByRole("tab", { name: "Nhận xét" }).click();
  await page.getByRole("radio", { name: "0 / 4" }).check();
  const request = page.waitForRequest("**/questions/501/rate");
  await rate.click();
  expect((await request).postDataJSON()).toEqual({ rating: 0 });
  await expect(page.getByText("Bạn đã đánh giá câu hỏi này.")).toBeVisible();
});

test("submission detail separates review status and question navigation", async ({ page }, info) => {
  await setup(page, info.project.name === "ui-mobile");
  await goTo(page, "/submissions/60");
  await expect(page.getByRole("heading", { name: "Thông tin bộ câu hỏi" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kết quả xét duyệt" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Câu hỏi trong bộ" })).toBeVisible();
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-submission-detail-${info.project.name}.png` });
  await page.getByRole("link", { name: /^Câu 1/ }).click();
  await expect(page.locator("#submission-question-1")).toBeFocused();
});

test("contribution navigation keeps edit and report actions distinct", async ({ page }, info) => {
  await setup(page, info.project.name === "ui-mobile");
  await page.route("**/api/v1/games/error-reports/mine?*", route => route.fulfill({ json: ok({
    items: [{ question_id: 601, content: "Câu hỏi cần kiểm tra", subject_name: "Hệ điều hành", reviewed: false }],
    has_more: false,
  }) }));
  await goTo(page, "/submissions?status=PENDING");
  const edit = page.getByRole("link", { name: /^Chỉnh sửa:/ });
  const detail = page.getByRole("link", { name: "Bộ câu hỏi đang soạn của tôi", exact: true });
  await expect(detail).toBeVisible();
  expect((await edit.boundingBox())!.y).toBeGreaterThan((await detail.boundingBox())!.y);
  await edit.click();
  await expect(page.getByRole("heading", { name: "Chỉnh sửa bộ câu hỏi" })).toBeVisible();
  await expect(page.getByLabel("Tiêu đề bộ câu hỏi")).toHaveValue("Bộ câu hỏi đang soạn của tôi");
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-edit-${info.project.name}.png` });
  await goTo(page, "/submissions?tab=error-reports");
  await expect(page.getByRole("heading", { name: "Câu hỏi cần kiểm tra" })).toBeVisible();
  await expect(page.getByText("Chờ xử lý", { exact: true })).toBeVisible();
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-reports-${info.project.name}.png` });
});

test("proposal editor validates missing confidence and preserves 0 and 4 in its payload", async ({ page }, info) => {
  await setup(page, info.project.name === "ui-mobile");
  await goTo(page, "/submissions/new");
  await page.getByLabel("Tiêu đề bộ câu hỏi").fill("Bộ luyện tập về tiến trình");
  await chooseOption(page, "Lớp học phần", /171146/);
  const score = page.getByRole("group", { name: /Mức tự tin/ });
  await expect(score.getByRole("radio", { checked: true })).toHaveCount(0);
  for (const [index, number] of [undefined, 4, 2].entries()) {
    if (index) await page.getByRole("button", { name: "Thêm câu hỏi", exact: true }).click();
    await page.getByLabel("Nội dung câu hỏi", { exact: false }).fill(`Câu hỏi kiểm thử ${index + 1}?`);
    await page.getByLabel("Nội dung phương án 1", { exact: true }).fill("Phương án đúng");
    await page.getByLabel("Nội dung phương án 2", { exact: true }).fill("Phương án khác");
    await page.getByRole("checkbox", { name: "Phương án A đúng" }).check();
    if (number != null) await score.getByRole("radio", { name: `${number} / 4` }).check();
  }
  const submit = page.getByRole("button", { name: "Gửi đề xuất" });
  await submit.click();
  await expect(page.getByText("Chọn mức tự tin từ 0 đến 4.", { exact: true })).toBeVisible();
  await score.getByRole("radio", { name: "0 / 4" }).check();
  await page.getByRole("button", { name: "Thêm phương án" }).click();
  await page.getByRole("button", { name: "Gỡ phương án C" }).click();
  await page.getByRole("dialog", { name: "Gỡ phương án C?" }).getByRole("button", { name: "Gỡ phương án" }).click();
  await expect(page.getByLabel("Nội dung phương án 3", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.SNSQB_LEARNING_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-learning-editor-${info.project.name}.png`, fullPage: true });
  const request = page.waitForRequest("**/sessions/propose");
  await submit.click();
  expect((await request).postDataJSON().questions.map((item: { confidence: number }) => item.confidence)).toEqual([0, 4, 2]);
  await expect(page).toHaveURL(/\/submissions\/\d+$/);
});


test("learning routes stay within a tablet viewport", async ({ page }, info) => {
  test.skip(info.project.name !== "ui-desktop", "Run the tablet viewport once");
  await page.setViewportSize({ width: 820, height: 1024 });
  await setup(page, false);
  for (const [path, heading] of [
    ["/practice-catalog", "Học tập"],
    ["/question-bank?type=QUESTION", "Tìm theo câu hỏi"],
    ["/practice/50", set.title],
    ["/submissions", "Học tập"],
    ["/submissions/60", "Thông tin bộ câu hỏi"],
    ["/submissions/new", "Tạo bộ câu hỏi"],
  ]) {
    await goTo(page, path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("processed submissions preserve mixed review outcomes and editing restrictions", async ({ page }, info) => {
  const state = await setup(page, info.project.name === "ui-mobile");
  const submission = state.sessions.get(60)!;
  submission.status = "RESOLVED";
  const first = submission.questions[0];
  first.status = "APPROVED";
  submission.questions.push({ ...first, question_id: first.question_id + 1000, status: "REJECTED" });
  await page.route("**/api/v1/sessions/my-submissions/60", route => route.fulfill({ json: ok(submission) }));
  await goTo(page, "/submissions/60");
  const summary = page.locator(".learning-review-counts");
  await expect(summary.getByText("Đã duyệt")).toBeVisible();
  await expect(summary.getByText("Từ chối")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tùy chọn bộ câu hỏi" })).toHaveCount(0);
});

test("lecturer can reach the catalog and legacy question search", async ({ page }, info) => {
  test.skip(info.project.name !== "ui-desktop", "Run lecturer coverage once");
  await installAcademicMock(page, academicState(), "LECTURER");
  await page.route("**/api/v1/sessions/practice-catalog?*", route => route.fulfill({ json: ok({ contents: [set] }) }));
  await signIn(page);
  await goTo(page, "/practice-catalog");
  await expect(page.getByRole("heading", { name: "Kho luyện tập", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: set.title, exact: true })).toBeVisible();
  await goTo(page, "/question-bank?type=QUESTION");
  await expect(page.getByRole("button", { name: "Câu hỏi", pressed: true, exact: true })).toBeVisible();
  await expect(page.getByText("Bộ lập lịch CPU làm nhiệm vụ gì?", { exact: true })).toBeVisible();
});

test("lecturer submission detail and editor keep the question panel in the workspace", async ({ page }) => {
  const state = academicState();
  state.sessions.get(60)!.owner = 303;
  await installAcademicMock(page, state, "LECTURER");
  await page.route("**/api/v1/comments?*", route => route.fulfill({ json: ok({ items: [] }) }));
  await signIn(page);

  const workspace = page.locator(".learning-workspace-body[data-context]");
  const panel = workspace.locator(".learning-workspace-panel");
  await goTo(page, "/submissions/60");
  await expect(panel.getByRole("heading", { name: "Mục lục câu hỏi" })).toBeVisible();
  await expect(workspace.locator(".learning-workspace-main").getByRole("heading", { name: "Câu hỏi trong bộ" })).toBeVisible();

  await page.getByRole("button", { name: "Tùy chọn bộ câu hỏi" }).click();
  await page.getByRole("link", { name: "Chỉnh sửa bộ câu hỏi" }).click();
  await expect(page).toHaveURL("/submissions/60/edit");
  await expect(panel.locator(".submission-editor-navigator")).toBeVisible();
  await expect(workspace.locator(".learning-workspace-main").getByRole("form", { name: "Sửa bộ câu hỏi" })).toBeVisible();

  await goTo(page, "/submissions/new");
  await expect(panel.locator(".submission-editor-navigator")).toBeVisible();
  await expect(workspace.locator(".learning-workspace-main").getByRole("form", { name: "Tạo bộ câu hỏi" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});
