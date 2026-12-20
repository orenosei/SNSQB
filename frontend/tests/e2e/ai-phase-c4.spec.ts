import { academicState, installAcademicMock } from "./academic-fixture";
import { expect, ok, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

test("AI continuation uses the saved edit log and preserves draft on a version conflict", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "dark"));
  const state = academicState();
  await installAcademicMock(page, state, "LECTURER");
  const drafts: unknown[] = [];
  await page.route("**/api/v1/questions/701/ai-refine", route => {
    drafts.push(route.request().postDataJSON());
    if (drafts.length === 2) return route.fulfill({ status: 500, json: { code: "ERROR" } });
    return route.fulfill({ json: ok({
      edit_log_id: drafts.length === 1 ? 71 : 72,
      suggested_question: { content: drafts.length === 1 ? "Đề xuất trước" : "Đề xuất tiếp theo",
        explanation: "Giải thích đáp án", options: [{ key: "A", text: "Phương án đúng", is_correct: true }] },
      hallucination_audit: { is_hallucinated: true, belief_tree_depth: 3,
        violations: [{ node_statement: "Mệnh đề cần kiểm tra", severity: "HIGH" }] },
    }) });
  });
  let attempts = 0;
  await page.route("**/api/v1/questions/701/ai-apply", route => {
    expect(route.request().postDataJSON()).toEqual({
      edit_log_id: 72, approve: true, audit_acknowledged: true,
    });
    attempts++;
    return route.fulfill({ status: attempts === 1 ? 422 : 412, json: { code: "ERROR" } });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews/70");
  await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
  await page.getByRole("button", { name: "Tinh chỉnh bằng AI" }).first().click();
  const dialog = page.getByRole("dialog");
  const prompt = dialog.getByRole("textbox", { name: "Yêu cầu tinh chỉnh" });
  await prompt.fill("   ");
  await expect(dialog.getByRole("button", { name: "Tạo đề xuất" })).toBeDisabled();
  await prompt.fill("Sửa đề bài");
  await dialog.getByRole("button", { name: "Tạo đề xuất" }).click();
  await expect(dialog.getByRole("heading", { name: "Câu hỏi gốc" })).toBeVisible();
  await expect(dialog.getByText("Đề xuất trước")).toBeVisible();
  await expect(dialog.getByText(/Mệnh đề cần kiểm tra/)).toBeVisible();
  const confirm = dialog.getByRole("checkbox");
  await confirm.check();
  await prompt.fill("Sửa lời giải");
  const continueButton = dialog.getByRole("button", { name: "Tiếp tục tinh chỉnh" });
  await continueButton.click();
  await expect.poll(() => drafts.length).toBe(2);
  await expect(continueButton).toBeEnabled();
  await expect(dialog.getByText("Đề xuất trước")).toBeVisible();
  await expect(prompt).toHaveValue("Sửa lời giải");
  await continueButton.click();
  await expect(dialog.getByText("Đề xuất tiếp theo")).toBeVisible();
  expect(drafts).toEqual([
    { prompt: "Sửa đề bài" },
    { prompt: "Sửa lời giải", previous_edit_log_id: 71 },
    { prompt: "Sửa lời giải", previous_edit_log_id: 71 },
  ]);
  const apply = dialog.getByRole("button", { name: "Áp dụng đề xuất" });
  await expect(apply).toBeDisabled();
  await confirm.check();
  await apply.click();
  await expect(dialog.getByText(/Hãy xác nhận đã tự rà soát/)).toBeVisible();
  await expect(confirm).not.toBeChecked();
  await confirm.check();
  await apply.click();
  await expect(dialog.getByText(/Câu hỏi đã thay đổi/)).toBeVisible();
  await expect(apply).toBeDisabled();
  await expect(dialog.getByText("Đề xuất tiếp theo")).toBeVisible();
  await expect(prompt).toHaveValue("Sửa lời giải");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  expect(state.reviewOpens).toBe(1);
  expect(attempts).toBe(2);
  state.sessions.get(70)!.questions[0].content = "Câu hiện tại trên máy chủ";
  await dialog.getByRole("button", { name: "Tải câu hỏi hiện tại" }).click();
  await expect(dialog.getByText("Câu hiện tại trên máy chủ")).toBeVisible();
  await expect(prompt).toHaveValue("Sửa lời giải");
  await expect(apply).toHaveCount(0);
  expect(state.reviewOpens).toBe(2);
});

test("AI apply denies out-of-scope changes and leaves the original untouched", async ({ page }) => {
  const state = academicState();
  await installAcademicMock(page, state, "LECTURER");
  await page.route("**/api/v1/questions/701/ai-refine", route =>
    route.fulfill({ json: ok({ edit_log_id: 81, suggested_question: { content: "Đề xuất ngoài quyền" } }) }));
  await page.route("**/api/v1/questions/701/ai-apply", route =>
    route.fulfill({ status: 403, json: { code: "1009" } }));
  await signIn(page);
  await goTo(page, "/lecturer/reviews/70");
  await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
  await page.getByRole("button", { name: "Tinh chỉnh bằng AI" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Sửa câu");
  await dialog.getByRole("button", { name: "Tạo đề xuất" }).click();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Áp dụng đề xuất" }).click();
  await expect(dialog.getByText(/Bạn không có quyền xử lý/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Áp dụng đề xuất" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
  await expect(page.getByText("Đề xuất ngoài quyền")).toHaveCount(0);
  expect(state.reviewOpens).toBe(1);
});

test("duplicate review shows server text and image evidence and queues retry once", async ({ page }) => {
  await installAcademicMock(page, academicState(), "LECTURER");
  await page.route("**/api/v1/lecturer/sessions/70", route => route.fulfill({ json: ok({
    session_status: "REVIEWING", items: [{ question_id: 701, status: "PENDING",
      content: "Câu để dò trùng", can_retry_duplicate_check: true }],
    duplicate_warnings: [
      { question_id: 701, similar_question_id: 501, scope: "QUESTION_BANK",
        kind: "ANSWER_CONFLICT", similarity_score: 0.92, tier: "TRIGRAM" },
      { question_id: 701, similar_question_id: 502, scope: "SAME_SESSION",
        tier: "P_HASH", hamming_distance: 3, media_url: "https://example.com/image.png" },
    ],
  }) }));
  await page.route("**/api/v1/lecturer/sessions/70/questions/701/duplicate-matches", route =>
    route.fulfill({ json: ok([{ question_id: 501, content: "Câu đối sánh có lời giải", explanation: "Lời giải đã lưu" }]) }));
  let retried = 0;
  await page.route("**/api/v1/lecturer/questions/701/retry-duplicate-check", route => {
    expect(route.request().method()).toBe("POST");
    retried++;
    return route.fulfill({ json: ok(null) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews/70");
  await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
  await expect(page.getByText(/92%.*Mâu thuẫn đáp án/)).toBeVisible();
  await expect(page.getByText(/Khoảng cách Hamming: 3/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Xem ảnh đối sánh" })).toHaveAttribute("href", "https://example.com/image.png");
  await page.getByRole("button", { name: "Xem đối sánh" }).click();
  await expect(page.getByText("Lời giải đã lưu")).toBeVisible();
  const retry = page.getByRole("button", { name: "Yêu cầu dò trùng lại" });
  await retry.click();
  await expect(page.getByText(/Đã đưa yêu cầu vào hàng chờ/)).toBeVisible();
  await expect(retry).toBeDisabled();
  expect(retried).toBe(1);
});
