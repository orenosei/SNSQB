import { academicState, installAcademicMock } from "./academic-fixture";
import { chooseOption, expect, ok, profile, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

test("exam pie fills the full circle for mixed and single difficulty levels", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  await page.route("**/api/v1/lecturer/exams/my-exams**", route => route.fulfill({ json: ok({
    items: [
      { exam_id: 80, question_count: 20, statistic: { easy_count: 1, medium_count: 4, hard_count: 0, unclassified_count: 15 } },
      { exam_id: 81, question_count: 10, statistic: { easy_count: 10 } },
    ],
  }) }));
  await signIn(page);
  await goTo(page, "/lecturer/exams");
  const pies = page.locator(".exam-pie");
  await expect(pies.first()).toHaveCSS("background-image", /conic-gradient.*5%.*25%.*100%/);
  await expect(pies.last()).toHaveCSS("background-image", /conic-gradient.*100%/);
});

test("exam review opens in place and downloads the export in one click", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  await page.route("**/mock-export/**", route => route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4" }));
  await signIn(page);
  await goTo(page, "/lecturer/exams");
  await page.getByRole("button", { name: "Soát đề" }).first().click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByRole("heading", { name: "Phân bố độ khó" })).toBeVisible();
  await preview.getByRole("button", { name: "Xuất tệp" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải xuống" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.getByRole("status").filter({ hasText: "Đã bắt đầu tải" })).toBeVisible();
});

test("exam cursor navigation preserves the selected subject and resets when it changes", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  const calls: string[] = [];
  await page.route("**/api/v1/lecturer/exams/my-exams?**", (route) => {
    const query = new URL(route.request().url()).searchParams;
    calls.push(query.toString());
    return route.fulfill({ json: ok({
      items: [],
      pagination: { after: 10, has_next: !query.has("after"), before: 20, has_prev: query.has("after") },
    }) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/exams?subject_id=10");
  await expect(page.getByRole("button", { name: "Trang trước" })).toBeDisabled();
  await expect(page.locator(".exam-pagination [aria-current]")).toHaveText("Trang 1");
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.locator(".exam-pagination [aria-current]")).toHaveText("Trang 2");
  await expect(page.getByRole("button", { name: "Trang sau" })).toBeDisabled();
  await page.getByRole("button", { name: "Trang trước" }).click();
  await expect.poll(() => calls.some(query => {
    const p = new URLSearchParams(query);
    return p.get("subject_id") === "10" && p.get("before") === "20" && !p.has("after");
  })).toBe(true);
  await chooseOption(page, "Môn học", "IT3010 · Cấu trúc dữ liệu");
  await expect(page).toHaveURL("/lecturer/exams?subject_id=20");
});

test("exam generation blocks a count exceeding the permitted bank stock", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  let generated = 0;
  await page.route("**/api/v1/lecturer/exams/generate", route => {
    generated++;
    return route.fallback();
  });
  await signIn(page);
  await goTo(page, "/lecturer/exams/new");
  await chooseOption(page, "Môn học", "IT3070 · Hệ điều hành");
  await expect(page.getByText("20 câu có thể dùng để tạo đề")).toBeVisible();
  await page.getByLabel("171146 · Hệ điều hành", { exact: true }).check();
  await page.getByLabel("Số câu hỏi (tùy chọn)").fill("21");
  await page.getByRole("button", { name: "Tạo đề thi", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("chỉ có 20 câu");
  expect(generated).toBe(0);
});

test("video subject filter starts a new cursor and prevents repeated pages", async ({ page }) => {
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([
    { subject_id: 10, code: "IT3070", name: "Hệ điều hành" },
    { subject_id: 20, code: "IT3010", name: "Cấu trúc dữ liệu" },
  ]) }));
  const calls: URLSearchParams[] = [];
  await page.route("**/api/v1/video-posts?**", route => {
    const query = new URL(route.request().url()).searchParams;
    calls.push(query);
    return route.fulfill({ json: ok({
      items: [{ post_id: 10, content: "Bài giảng thử", author: profile }],
      pagination: { after: 10, has_next: query.get("subject_id") === "10" },
    }) });
  });
  await signIn(page);
  await goTo(page, "/videos?subject_id=10");
  await page.getByRole("button", { name: "Xem thêm" }).click();
  await expect.poll(() => calls.some(query => query.get("after") === "10")).toBe(true);
  await expect(page.getByText("Bài giảng thử", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Xem thêm" })).toHaveCount(0);
  await chooseOption(page, "Môn học", "IT3010 · Cấu trúc dữ liệu");
  await expect.poll(() => calls.some(query => query.get("subject_id") === "20" && !query.has("after"))).toBe(true);
});
