import { chooseOption, expect, ok, profile, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

test("lecturer filters only semesters returned for assigned classes", async ({ page }) => {
  const current = { course_class_id: 4, class_code: "B3-Hiện tại", semester_id: 10, semester_name: "20261", active_semester: true };
  const historical = { course_class_id: 5, class_code: "B3-Lịch sử", semester_id: 9, semester_name: "20252", active_semester: false };
  const requests: string[] = [];
  await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/lecturer/course-classes/my-classes**", route => {
    const query = new URL(route.request().url()).searchParams;
    requests.push(query.toString());
    return route.fulfill({ json: ok(query.has("semester_id") ? [historical] :
      query.get("include_history") === "true" ? [current, historical] : [current]) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/course-classes");
  await expect(page.getByRole("link", { name: current.class_code, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: historical.class_code, exact: true })).toHaveCount(0);
  await chooseOption(page, "Phạm vi lớp", "Lớp lịch sử");
  await expect(page.getByRole("link", { name: historical.class_code, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: current.class_code, exact: true })).toHaveCount(0);
  await chooseOption(page, "Học kỳ", "20252");
  await expect.poll(() => requests).toContain("semester_id=9");
  expect(requests).toContain("include_history=true");
});

test("topic conflict keeps draft until lecturer explicitly accepts the current version", async ({ page }) => {
  let version = 1;
  const writes: number[] = [];
  await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([{ subject_id: 10, name: "Cơ sở dữ liệu" }]) }));
  await page.route("**/api/v1/lecturer/subjects/10/topics**", route => {
    if (route.request().method() !== "PUT")
      return route.fulfill({ json: ok([{ id: 5, name: version === 1 ? "Chỉ mục" : "Tên mới trên máy chủ", active: true, version }]) });
    writes.push(route.request().postDataJSON().version);
    if (version === 1) {
      version = 2;
      return route.fulfill({ status: 412, json: { code: "PRECONDITION_FAILED" } });
    }
    return route.fulfill({ json: ok({ id: 5, version: 3, name: "Bản soạn riêng", active: true }) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/topics");
  await chooseOption(page, "Môn học", /Cơ sở dữ liệu/);
  const field = page.getByRole("textbox", { name: "Tên chủ đề", exact: true });
  await field.fill("Bản soạn riêng");
  const save = page.getByRole("button", { name: "Lưu chủ đề" });
  await save.click();
  const acknowledge = page.getByRole("button", { name: "Xác nhận dùng phiên bản mới" });
  await expect(acknowledge).toBeVisible();
  await expect(field).toHaveValue("Bản soạn riêng");
  await expect(save).toBeDisabled();
  expect(writes).toEqual([1]);
  await acknowledge.click();
  await save.click();
  await expect.poll(() => writes).toEqual([1, 2]);
});
