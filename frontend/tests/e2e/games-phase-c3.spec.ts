import { chooseOption, expect, ok, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

test("Game 2 validates both counts; Game 3 remains unavailable; Game 4 submits once", async ({ page }) => {
  await page.route("**/api/v1/sessions/my-submissions**", (route) =>
    route.fulfill({ json: ok({ contents: [{ session_id: 11, title: "Phiên thử", question_counts: 3 }] }) }));
  await page.route("**/api/v1/subjects", (route) =>
    route.fulfill({ json: ok([{ subject_id: 21, name: "Môn thử" }]) }));
  const requests: unknown[] = [];
  await page.route("**/api/v1/games/prediction/*", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: ok({ prediction_id: 1 }) });
  });
  await signIn(page);
  await goTo(page, "/rewards?tab=games");
  await chooseOption(page, "Bộ câu hỏi đã gửi", "Phiên thử");
  await page.getByRole("spinbutton", { name: "Số câu do AI tạo được duyệt" }).fill("2");
  const human = page.getByRole("spinbutton", { name: "Số câu do con người tạo được duyệt" });
  const send = page.getByRole("button", { name: "Gửi dự đoán" });
  await human.fill("2");
  await expect(send).toBeDisabled();
  await human.fill("1");
  await send.click();
  await expect(send).toBeDisabled();
  await expect(page.getByText("Đã gửi dự đoán.")).toBeVisible();
  await chooseOption(page, "Chọn minigame", "Dự đoán mức độ yêu thích");
  await expect(page.getByText(/Chưa có chế độ tham gia riêng/)).toBeVisible();
  await chooseOption(page, "Chọn minigame", "Quy mô ngân hàng");
  await chooseOption(page, "Môn học", "Môn thử");
  await page.getByRole("spinbutton").fill("0");
  await send.click();
  await expect(page.getByText("Đã gửi dự đoán.")).toBeVisible();
  await expect(send).toBeDisabled();
  expect(requests).toEqual([
    { session_id: 11, predicted_llm_count: 2, predicted_human_count: 1 },
    { subject_id: 21, predicted_bank_size: 0 },
  ]);
});

for (const scenario of ["open", "closed", "incomplete", "missing"] as const) {
  test(`Game 6 handles a session that is ${scenario}`, async ({ page }) => {
    await page.route("**/api/v1/sessions/my-submissions**", (route) =>
      route.fulfill({ json: ok({ contents: [] }) }));
    const now = Date.now();
    await page.route("**/api/v1/games/prediction/active-session", (route) => {
      if (scenario === "missing") return route.fulfill({ status: 404 });
      return route.fulfill({ json: ok({
        session_id: 51,
        start_time: new Date(now - 120000).toISOString(),
        end_time: new Date(now + (scenario === "closed" ? -60000 : 60000)).toISOString(),
        questions: Array.from({ length: scenario === "incomplete" ? 6 : 7 },
          (_, index) => ({ question_id: index + 1, content: `Câu mẫu ${index}` })),
      }) });
    });
    let attempts = 0;
    await page.route("**/api/v1/games/prediction/submit", (route) => {
      expect(route.request().postDataJSON()).toEqual({
        minigame_session_id: 51, selected_llm_question_ids: [1],
      });
      if (++attempts === 1) return route.abort("internetdisconnected");
      return route.fulfill({ json: ok({ prediction_id: 52 }) });
    });
    await signIn(page);
    await goTo(page, "/rewards?tab=games");
    await chooseOption(page, "Chọn minigame", "Nhận diện câu hỏi AI");
    const submit = page.getByRole("button", { name: "Nộp dự đoán" });
    if (scenario === "missing") {
      await expect(page.getByText("Hiện chưa có phiên chơi mở.")).toBeVisible();
      await expect(submit).toHaveCount(0);
      return;
    }
    if (scenario !== "open") {
      await expect(submit).toBeDisabled();
      expect(attempts).toBe(0);
      return;
    }
    const first = page.getByRole("checkbox").first();
    await first.check();
    await submit.click();
    await expect(submit).toBeEnabled();
    await expect(first).toBeChecked();
    await submit.click();
    await expect(page.getByText("Đã nộp dự đoán.")).toBeVisible();
    await expect(submit).toBeDisabled();
    expect(attempts).toBe(2);
  });
}

test("prediction history follows both server cursors and displays server outcomes", async ({ page }) => {
  await page.route("**/api/v1/games/prediction/game-1/classes", (route) => route.fulfill({ json: ok([]) }));
  const cursors: string[][] = [];
  await page.route("**/api/v1/games/my-predictions**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    cursors.push(params.getAll("before").concat(params.getAll("after")));
    const older = params.get("after") === "20";
    return route.fulfill({ json: ok({
      contents: [{ prediction_id: older ? 19 : 20, game_type: older ? "GAME_3_AUTHOR_CONFIDENCE" : "GAME_1_PARTICIPANTS",
        actual_data: older ? { outcome: "INSUFFICIENT_RATINGS" } : undefined,
        status: older ? "RESOLVED" : "PENDING", is_correct: older ? false : undefined }],
      pagination: older ? { has_prev: true, before: 19 } : { has_next: true, after: 20 },
    }) });
  });
  await signIn(page);
  await goTo(page, "/rewards?tab=predictions");
  await expect(page.getByText("Đang chờ kết quả")).toBeVisible();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/after=20/);
  await expect(page.getByText("Chưa đủ lượt đánh giá")).toBeVisible();
  await page.getByRole("button", { name: "Trang trước" }).click();
  await expect(page).toHaveURL(/before=19/);
  await expect(page.getByText("Đang chờ kết quả")).toBeVisible();
  expect(cursors).toEqual([[], ["20"], ["19"]]);
});
