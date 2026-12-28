import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

test("ALL groups typed results, uses server offsets and opens a subject by ID", async ({ page }) => {
  await installSocialMock(page, socialState());
  const queries: URLSearchParams[] = [];
  const history: string[] = [];
  const term = "dữ liệu cơ sở";
  const subject = { type: "SUBJECT", subject: { subject_id: 7, subject_name: "Cơ sở dữ liệu", subject_code: "DB" } };
  const question = { type: "QUESTION", question: {
    question_id: 42, question_code: "DB_42", content: "Khóa chính dùng để làm gì?",
    subject_name: "Cơ sở dữ liệu", difficulty: "UNCLASSIFIED", session_id: 12,
    options: [{ key: "A", text: "Định danh bản ghi" }, { key: "B", text: "Sắp xếp bản ghi" }],
  } };
  await page.route("**/api/v1/search/saved", route => {
    if (route.request().method() !== "POST") return route.fallback();
    history.push(route.request().postDataJSON().query);
    return route.fulfill({ json: ok(null) });
  });
  await page.route("**/api/v1/search?**", route => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    return route.fulfill({ json: ok({
      items: query.get("type") === "SUBJECT" || query.has("after")
        ? [subject] : [{ type: "USER", user: profile }, question, subject],
      pagination: { has_next: query.get("type") === "ALL", after: 10 },
    }) });
  });
  await page.route("**/api/v1/subjects", route =>
    route.fulfill({ json: ok([{ subject_id: 7, name: "Cơ sở dữ liệu", code: "DB" }]) }));
  await page.route("**/api/v1/subjects/7/topics", route => route.fulfill({ json: ok([]) }));
  await page.route("**/api/v1/sessions/practice-catalog?**", route => route.fulfill({ json: ok({ contents: [] }) }));
  await signIn(page);
  await goTo(page, "/search?type=ALL");
  const field = page.getByLabel("Từ khóa tìm kiếm");
  await field.fill(term);
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: "Người dùng", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Môn học", exact: true })).toBeVisible();
  const questionResult = page.getByRole("region", { name: "Câu hỏi", exact: true });
  await expect(questionResult.getByRole("heading", { name: question.question.content })).toBeVisible();
  await expect(questionResult.getByText("Chưa phân loại")).toHaveCount(0);
  await questionResult.getByRole("button", { name: "Xem chi tiết câu hỏi" }).click();
  await expect(questionResult.getByText("Định danh bản ghi")).toBeVisible();
  await expect(questionResult.getByRole("link", { name: "Luyện tập" })).toHaveAttribute("href", "/practice/12");
  await page.getByRole("button", { name: "Xem thêm", exact: true }).click();
  await expect.poll(() => queries.some(query => query.get("after") === "10" && query.get("query") === term)).toBe(true);
  await expect(page.getByRole("button", { name: "Xem thêm", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Cơ sở dữ liệu", exact: true })).toHaveCount(1);
  await page.getByRole("tab", { name: "Môn học", exact: true }).click();
  await expect.poll(() => queries.some(query => query.get("type") === "SUBJECT" && !query.has("after"))).toBe(true);
  expect(history).toEqual([term]);
  await page.getByRole("link", { name: /Xem bộ luyện tập theo môn/ }).click();
  await expect(page).toHaveURL("/practice-catalog?subject=7");
  await page.goBack();
  await expect(field).toHaveValue(term);
  await page.getByRole("button", { name: "Xóa từ khóa" }).click();
  await expect(page).toHaveURL("/search?type=SUBJECT");
  await expect(field).toHaveValue("");
  expect(history).toEqual([term]);
});
