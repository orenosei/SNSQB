import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

const subject = { type: "SUBJECT", subject: { subject_id: 7, subject_name: "Công nghệ Web", subject_code: "WEB" } };
const question = { type: "QUESTION", question: {
  question_id: 42, question_code: "WEB_42", content: "DNS có vai trò gì trên Web?",
  subject_name: "Công nghệ Web", difficulty: "UNCLASSIFIED", session_id: 12,
  options: [{ key: "A", text: "Phân giải tên miền" }],
} };
const results = {
  SUBJECT: [subject],
  QUESTION: [question],
  USER: [{ type: "USER", user: profile }],
  POST: [{ type: "POST", post: { post_id: 10, content: "Thảo luận Web" } }],
  SESSION: [{ type: "SESSION", session: { session_id: 12, title: "Ôn tập Web", question_count: 8 } }],
};

test("Explore landing, grouped previews, typed results and empty search", async ({ page }) => {
  await installSocialMock(page, socialState());
  const queries: URLSearchParams[] = [];
  const history: string[] = [];
  const saved = new Map([[6, "web"], [7, "đồ thị"]]);
  await page.route("**/api/v1/search/saved", route => {
    if (route.request().method() === "POST") {
      history.push(route.request().postDataJSON().query);
      return route.fulfill({ json: ok(null) });
    }
    return route.fulfill({ json: ok({
      saved_searches: [...saved].map(([saved_search_id, query_text]) => ({ saved_search_id, query_text })),
      trending_searches: ["Phát triển Web", "Cơ sở dữ liệu", "Đồ thị", "Thiết kế giao diện", "React", "Kiến trúc phần mềm"],
    }) });
  });
  await page.route("**/api/v1/search/saved/*", route => {
    expect(route.request().method()).toBe("DELETE");
    saved.delete(Number(new URL(route.request().url()).pathname.split("/").at(-1)));
    return route.fulfill({ json: ok(null) });
  });
  await page.route("**/api/v1/search?**", route => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    const kind = query.get("type") as keyof typeof results;
    const term = query.get("query");
    const available = Object.hasOwn(results, kind) ? results[kind] : [subject];
    const items = term?.startsWith("we") ? available : [];
    const extra = kind === "QUESTION" && items.length > 0;
    const after = query.has("after");
    return route.fulfill({ json: ok({
      items: extra && after ? [question, { ...question, question: { ...question.question, question_id: 43 } }] : items,
      total_hits: extra ? 2 : items.length,
      pagination: { has_next: extra && !after, after: extra && !after ? 19 : undefined },
    }) });
  });
  await page.route("**/api/v1/subjects", route =>
    route.fulfill({ json: ok([{ subject_id: 7, name: "Công nghệ Web", code: "WEB" }]) }));
  await page.route("**/api/v1/subjects/7/topics", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/sessions/practice-catalog?**", route => route.fulfill({ json: ok({ contents: [{ session_id: 12, title: "Ôn tập Web", subject_name: "Công nghệ Web", question_counts: 8 }] }) }));
  await page.route("**/api/v1/sessions/12/questions", route => route.fulfill({ json: ok({
    session_id: 12,
    title: "Ôn tập Web",
    questions: [
      { question_id: 41, content: "Câu hỏi trước", options: [] },
      question.question,
    ],
  }) }));
  await page.route("**/api/v1/questions/42/statistics", route => route.fulfill({ json: ok({}) }));
  await page.route("**/api/v1/questions/42/ratings?**", route => route.fulfill({ json: ok({ items: [] }) }));
  await signIn(page);
  await goTo(page, "/search");
  await expect(page.getByRole("heading", { name: "Khám phá môn học" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Khám phá không gian học tập" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Bộ câu hỏi luyện tập" })).toBeVisible();
  const trending = page.getByRole("region", { name: "Đang được tìm kiếm" });
  await expect(trending.getByRole("listitem")).toHaveCount(5);
  await trending.getByRole("button", { name: "Xem thêm" }).click();
  await expect(trending.getByRole("listitem")).toHaveCount(6);
  await trending.getByRole("button", { name: "Thu gọn" }).click();
  await expect(trending.getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "Xóa tất cả" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa khỏi lịch sử" }).click();
  await expect.poll(() => saved.size).toBe(0);
  const field = page.getByRole("combobox", { name: "Từ khóa tìm kiếm" });
  await field.fill("we");
  await expect(page.getByRole("listbox", { name: "Gợi ý tìm kiếm" })).toBeVisible();
  await field.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toHaveCount(1);
  await field.press("Escape");
  await field.fill("web");
  await field.press("Enter");
  for (const label of ["Môn học", "Người dùng", "Bài viết", "Câu hỏi", "Bộ câu hỏi"]) {
    await expect(page.getByRole("region", { name: label, exact: true })).toBeVisible();
  }
  const post = page.getByRole("region", { name: "Bài viết", exact: true }).getByRole("article").first();
  await expect(post.getByRole("link", { name: "Xem bài viết", exact: true })).toHaveCount(0);
  await post.getByRole("link", { name: "Mở bài viết đầy đủ" }).press("Enter");
  await expect(page.getByRole("dialog", { name: "Bài viết", exact: true })).toBeVisible();
  await page.getByRole("dialog", { name: "Bài viết", exact: true }).getByRole("button", { name: "Đóng hộp thoại" }).click();
  await expect(page.getByRole("dialog", { name: "Bài viết", exact: true })).toHaveCount(0);
  expect(queries.filter(query => query.get("query") === "web").every(query => !query.has("after"))).toBe(true);
  await page.getByRole("button", { name: "Xem tất cả kết quả: Câu hỏi" }).click();
  await expect(page).toHaveURL(/query=web&type=QUESTION/);
  await expect.poll(() => queries.some(query => query.get("after") === "19")).toBe(true);
  const questionResult = page.getByRole("region", { name: "Câu hỏi", exact: true });
  const questionButtons = questionResult.getByRole("button", { name: question.question.content, exact: true });
  await expect(questionButtons).toHaveCount(2);
  await questionButtons.first().click();
  await expect(questionResult.getByText("Phân giải tên miền")).toBeVisible();
  const practice = questionResult.getByRole("link", { name: "Mở bộ tại câu này" }).first();
  await expect(practice).toHaveAttribute("href", "/practice/12?question_id=42");
  await practice.click();
  await expect(page).toHaveURL("/practice/12?question_id=42");
  const workspace = page.locator(".learning-workspace-body[data-context]");
  await expect(workspace.locator(".learning-workspace-panel").getByRole("progressbar")).toBeVisible();
  await expect(workspace.locator(".learning-workspace-main").getByText(question.question.content)).toBeVisible();
  await page.goBack();
  await expect(field).toHaveValue("web");
  for (const label of ["Người dùng", "Bài viết", "Bộ câu hỏi", "Môn học"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByRole("region", { name: label, exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: /Khám phá môn học/ }).click();
  await expect(page).toHaveURL("/practice-catalog?subject=7");
  await page.goBack();
  await expect(field).toHaveValue("web");
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await expect(page.getByRole("region", { name: "Môn học", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await field.fill("zzzz-khong-co");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: "Chưa tìm thấy kết quả" })).toBeVisible();
  expect(history).toEqual(["web", "zzzz-khong-co"]);
});
