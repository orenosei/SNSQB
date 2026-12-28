import { test, expect, ok, profile, signIn } from "./fixtures";
import { goTo } from "./social-fixture";

for (const outcome of ["success", "conflict", "forbidden"] as const) {
  test(`lecturer reviews an individual report · ${outcome}`, async ({ page }) => {
    await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
    await page.route("**/api/v1/lecturer/**", route => route.fulfill({
      json: ok(route.request().url().includes("my-classes") ? [] : { items: [] }),
    }));
    let posted = 0;
    await page.route("**/api/v1/games/error-reports**", route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/counts")) return route.fulfill({ json: ok({ pending: 2 }) });
      if (url.pathname.endsWith("/review")) {
        expect(url.pathname).toBe("/api/v1/games/error-reports/42/review");
        expect(route.request().postDataJSON()).toEqual({ report_key: "opaque-B", confirmed: outcome === "success", notes: "Đã đối chiếu" });
        posted++;
        return route.fulfill({ status: outcome === "conflict" ? 409 : outcome === "forbidden" ? 403 : 200,
          json: outcome === "success" ? ok("OK") : { message: "Từ chối" } });
      }
      if (url.pathname.endsWith("/42"))
        return route.fulfill({ json: ok({ reports: [
          { report_key: "opaque-A", description: "Phiếu A", status: "PENDING" },
          { report_key: "opaque-B", description: "Phiếu B", status: !posted || outcome === "forbidden" ? "PENDING" :
            outcome === "success" ? "CONFIRMED" : "REJECTED" },
        ] }) });
      return route.fulfill({ json: ok({ items: [{ question_id: 42, content: "Câu đang xét" }] }) });
    });
    await signIn(page);
    await goTo(page, "/lecturer/reviews");
    await page.getByRole("tab", { name: /Báo lỗi câu hỏi/ }).click();
    await page.getByRole("button", { name: "Câu đang xét" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const report = page.locator(".x-report-decision").filter({ hasText: "Phiếu B" });
    await report.getByRole("textbox").fill("Đã đối chiếu");
    const action = outcome === "success" ? "Xác nhận có lỗi" : "Bác báo lỗi";
    await report.getByRole("button", { name: action }).click();
    const confirmation = page.getByRole("dialog", { name: outcome === "success" ? "Xác nhận câu hỏi có lỗi?" : "Bác báo lỗi này?" });
    expect(posted).toBe(0);
    await confirmation.getByRole("button", { name: action }).click();
    if (outcome === "forbidden") {
      await expect(confirmation.getByRole("alert").filter({ hasText: "không có quyền" })).toBeVisible();
      await confirmation.getByRole("button", { name: "Hủy", exact: true }).click();
      await expect(report.getByRole("button", { name: "Bác báo lỗi" })).toBeDisabled();
      await expect(page.getByRole("alert").filter({ hasText: "không có quyền" })).toBeVisible();
    } else {
      await expect(report.getByText(outcome === "success" ? "Đã xác nhận" : "Đã bác bỏ")).toBeVisible();
      await expect(report.getByRole("button")).toHaveCount(0);
    }
    await expect(page.locator(".x-report-decision").filter({ hasText: "Phiếu A" }).getByText("Chờ duyệt")).toBeVisible();
    expect(posted).toBe(1);
  });
}

test("practice displays a withdrawn question and the student's existing report", async ({ page }) => {
  await page.route("**/api/v1/questions/501/statistics", route => route.fulfill({ json: ok({}) }));
  await page.route("**/api/v1/questions/501/ratings?*", route => route.fulfill({ json: ok({ items: [] }) }));
  await page.route("**/api/v1/sessions/50/questions", route => route.fulfill({ json: ok({
    session_id: 50, questions: [{ question_id: 501, content: "Câu đã thu hồi",
      confirmed_error: true, options: [{ key: "A", text: "Đáp án A" }],
      my_interaction: { can_report: false, reported: true, report_description: "Thiếu lựa chọn" },
    }],
  }) }));
  await signIn(page);
  await goTo(page, "/practice/50");
  await expect(page.getByText("Câu hỏi đã bị thu hồi do sai sót.")).toBeVisible();
  await expect(page.getByText("Đã báo lỗi · Thiếu lựa chọn")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tùy chọn câu hỏi" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Phiếu báo lỗi" })).toHaveCount(0);
  await expect(page.getByRole("form", { name: "Trả lời câu hỏi" }).locator("input").first()).toBeDisabled();
});
