import type { Locator, Page } from "@playwright/test";
import type { DuplicateMatchResponse, DuplicateWarning } from "../../src/lib/contracts/v2";
import { academicState, installAcademicMock, openMockReview } from "./academic-fixture";
import { expect, ok, signIn, test } from "./fixtures";

const endpoint = (questionId: number) => `/api/v1/lecturer/sessions/70/questions/${questionId}/duplicate-matches`;
const image = (key: string) => `https://media.example.test/${key}.svg`;
function question(id: number, text: string, key: string, answer: string) {
  return {
    question_id: id,
    content: text,
    explanation: `Lời giải ${key}`,
    image_urls: [image(key)],
    options: [
      { key: "A", text: `${key} phương án A`, is_correct: answer === "A", media_url: image(`${key}-a`) },
      { key: "B", text: `${key} phương án B`, is_correct: answer === "B" },
    ],
  } satisfies DuplicateMatchResponse;
}
const original = question(701, "Đề bài đang duyệt thứ nhất", "original-one", "A");
const other = question(702, "Đề bài đang duyệt thứ hai", "original-two", "B");
const first = { ...original, question_id: 511 };
const second = question(512, "Đề bài đối sánh thứ hai", "match-two", "B");
const third = { ...first, question_id: 513 };
const fourth = question(514, "Đề bài đối sánh thứ tư", "match-four", "B");
const records = [first, second, third, fourth];
const warnings: DuplicateWarning[] = [
  { question_id: 701, similar_question_id: 511, kind: "EXACT", scope: "QUESTION_BANK", tier: "RULE_BASED" },
  { question_id: 701, similar_question_id: 512, kind: "ANSWER_CONFLICT", scope: "SAME_SESSION", tier: "TRIGRAM", similarity_score: 0.91 },
  { question_id: 701, similar_question_id: 513, kind: "EXACT", scope: "QUESTION_BANK", tier: "RULE_BASED" },
  { question_id: 701, similar_question_id: 514, kind: "SIMILAR", scope: "QUESTION_BANK", tier: "TEXT_EMBEDDING", similarity_score: 0.83 },
];

test.beforeEach(async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
});

async function openReview(page: Page, duplicateWarnings: DuplicateWarning[] = []) {
  await page.route("https://media.example.test/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
  }));
  await page.route("**/api/v1/lecturer/sessions/70", route => route.fulfill({ json: ok({
    session_status: "REVIEWING",
    items: [original, other].map(item => ({ ...item, status: "PENDING", can_retry_duplicate_check: true })),
    duplicate_warnings: duplicateWarnings,
  }) }));
  await signIn(page);
  await openMockReview(page);
}

async function openMatches(page: Page, index = 0) {
  await page.getByRole("button", { name: "Xem đối sánh", exact: true }).nth(index).click();
  return page.getByRole("dialog", { name: "Đối sánh câu hỏi" });
}

const left = (dialog: Locator) => dialog.getByRole("region", { name: "Câu hỏi đang duyệt" });
const right = (dialog: Locator) => dialog.locator("#review-match-panel");
const matchTab = (dialog: Locator, id: number) =>
  dialog.getByRole("tab", { name: new RegExp(`^#${id}(?: ·|$)`) });

async function assertPreview(column: Locator, item: ReturnType<typeof question>) {
  await expect(column.locator(".comparison-column-header")).toContainText(`#${item.question_id}`);
  await expect(column.locator(".question-statement")).toHaveText(item.content);
  await expect(column.locator(".moderation-explanation p")).toHaveText(item.explanation);
  await expect(column.getByRole("img", { name: "Hình minh họa câu hỏi 1" })).toHaveAttribute("src", item.image_urls[0]);
  const options = column.locator(".question-option");
  await expect(options).toHaveCount(item.options.length);
  for (const [index, option] of item.options.entries()) {
    const row = options.nth(index);
    await expect(row.locator(".option-key")).toHaveText(option.key);
    await expect(row.locator("p")).toHaveText(option.text);
    await expect(row.locator(".question-marked-answer")).toHaveCount(option.is_correct ? 1 : 0);
    if (option.media_url)
      await expect(row.getByRole("img", { name: `Hình phương án ${option.key}` })).toHaveAttribute("src", option.media_url);
    else
      await expect(row.locator("img")).toHaveCount(0);
  }
}

function defer() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

test("renders each network record by ID and retains separate identical questions", async ({ page }) => {
  const refresh = defer();
  let reads = 0;
  const reordered = [fourth, third, first, second];
  await page.route(`**${endpoint(701)}`, async route => {
    expect(route.request().method()).toBe("GET");
    if (++reads === 1) return route.fulfill({ json: ok(records) });
    await refresh.promise;
    return route.fulfill({ json: ok(reordered) });
  });
  await page.route("**/api/v1/lecturer/questions/701/retry-duplicate-check", route => route.fulfill({ json: ok(null) }));
  await openReview(page, warnings);
  const response = page.waitForResponse(res => new URL(res.url()).pathname === endpoint(701));
  const dialog = await openMatches(page);
  const payload = (await (await response).json()).data as typeof records;
  expect(payload).toEqual(records);

  const kinds = ["Trùng hoàn toàn", "Mâu thuẫn đáp án", "Trùng hoàn toàn", "Tương tự"];
  for (const index of [0, 1, 2, 3, 1, 0, 3]) {
    const record = payload[index];
    const tab = matchTab(dialog, record.question_id);
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await assertPreview(left(dialog), original);
    await assertPreview(right(dialog), record);
    const meta = dialog.locator(".comparison-summary");
    await expect(meta.getByText(kinds[index], { exact: true })).toBeVisible();
    await expect(right(dialog)).toContainText(index === 1 ? "Cùng phiên" : "Ngân hàng câu hỏi");
    const score = meta.locator(".comparison-score");
    if (index === 1 || index === 3) await expect(score).toContainText(index === 1 ? "91%" : "83%");
    else await expect(score).toHaveCount(0);
  }
  for (const item of payload) await matchTab(dialog, item.question_id).click();
  await assertPreview(right(dialog), fourth);
  expect(reads).toBe(1);
  // A refetch started on one selection can complete after another is selected.
  await dialog.getByRole("button", { name: "Yêu cầu dò trùng lại" }).click();
  await expect.poll(() => reads).toBe(2);
  await matchTab(dialog, second.question_id).click();
  refresh.release();
  const tabs = dialog.getByRole("tablist", { name: /Kết quả đối sánh/ }).getByRole("tab");
  await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
  await expect(tabs.last()).toContainText("#512");
  await assertPreview(right(dialog), second);

  await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
  await expect(dialog).toHaveCount(0);
  await openMatches(page);
  await assertPreview(right(dialog), fourth);
});

test("keeps the review question visible and ignores a late response for a closed comparison", async ({ page }) => {
  const firstResponse = defer();
  const firstRouteDone = defer();
  const otherMatch = question(515, "Câu riêng cho phiên đối sánh thứ hai", "other-match", "B");
  await page.route(`**${endpoint(701)}`, async route => {
    await firstResponse.promise;
    try {
      await route.fulfill({ json: ok([first]) });
    } finally {
      firstRouteDone.release();
    }
  });
  await page.route(`**${endpoint(702)}`, route => route.fulfill({ json: ok([otherMatch]) }));
  await openReview(page);
  const started = page.waitForRequest(req => new URL(req.url()).pathname === endpoint(701));
  const dialog = await openMatches(page);
  await started;
  await expect(right(dialog).getByText("Đang tải câu đối sánh…")).toBeVisible();
  await assertPreview(left(dialog), original);
  await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
  await openMatches(page, 1);
  await assertPreview(left(dialog), other);
  await assertPreview(right(dialog), otherMatch);
  firstResponse.release();
  await firstRouteDone.promise;
  await assertPreview(right(dialog), otherMatch);
  await expect(dialog.getByText(first.content, { exact: true })).toHaveCount(0);
});

test("distinguishes transport errors, invalid payloads, absent details and an empty result", async ({ page }) => {
  let attempt = 0;
  await page.route(`**${endpoint(701)}`, route => {
    if (++attempt === 1) return route.fulfill({ status: 503, json: { message: "Dịch vụ đang tạm gián đoạn" } });
    if (attempt === 2) return route.fulfill({ json: ok(null) });
    return route.fulfill({ json: ok([{ question_id: 511 }]) });
  });
  await page.route(`**${endpoint(702)}`, route => route.fulfill({ json: ok([]) }));
  await openReview(page, [warnings[0], { ...warnings[3], matched_snippet: "Đoạn trích đã lưu từ cảnh báo" },
    { question_id: 999, question_index: 1, similar_question_id: 516, kind: "SIMILAR" }]);
  const dialog = await openMatches(page);
  const retry = right(dialog).getByRole("button", { name: "Thử lại" });
  await expect(right(dialog).getByRole("alert")).toBeVisible();
  await assertPreview(left(dialog), original);
  await retry.click();
  await expect(right(dialog).getByRole("alert")).toContainText("danh sách đối sánh thiếu dữ liệu");
  await retry.click();
  await expect(right(dialog).getByText("Máy chủ chưa trả chi tiết câu đối sánh này.")).toBeVisible();
  await expect(right(dialog).locator(".comparison-column-header")).toContainText("#511");
  await expect(right(dialog).locator(".moderation-preview")).toHaveCount(0);
  await matchTab(dialog, fourth.question_id).click();
  await expect(right(dialog).getByText("Đoạn trích đã lưu từ cảnh báo")).toBeVisible();
  await expect(right(dialog).locator(".moderation-preview")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
  await openMatches(page, 1);
  await expect(right(dialog).getByText("Chưa có câu đối sánh.")).toBeVisible();
  await assertPreview(left(dialog), other);
});
