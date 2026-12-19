import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("lecturer can read a pending question and distinguish its reports", async ({ request }) => {
  const email = process.env.SNSQB_TEST_LECTURER_EMAIL;
  const password = process.env.SNSQB_TEST_LECTURER_PASSWORD;
  test.skip(!email || !password, "Cần tài khoản giảng viên test.");
  const base = process.env.SNSQB_TEST_API_BASE_URL || "https://snsqb.duckdns.org/api/v1";
  const login = await request.post(`${base}/auth/login`, {
    data: { email, password, device_id: randomUUID(), platform: "WEB" },
  });
  expect(login.status()).toBe(200);
  const { data } = await login.json();
  expect(typeof data?.access_token).toBe("string");
  const headers = { Authorization: `Bearer ${data.access_token}` };
  try {
    const me = await request.get(`${base}/users/me`, { headers });
    expect((await me.json()).data?.role).toBe("LECTURER");
    const groups = await request.get(`${base}/games/error-reports`, { headers, params: { status: "PENDING", page: 0 } });
    expect(groups.status()).toBe(200);
    const { data: page } = await groups.json();
    expect(Array.isArray(page?.items)).toBe(true);
    const id = page.items[0]?.question_id;
    test.skip(!id, "Tài khoản không có phiếu chờ để kiểm tra chi tiết.");
    const detail = await request.get(`${base}/games/error-reports/${id}`, { headers });
    expect(detail.status()).toBe(200);
    const { data: question } = await detail.json();
    expect(question.question_id).toBe(id);
    expect(Array.isArray(question.reports)).toBe(true);
    const keys = new Set<string>();
    for (const report of question.reports) {
      expect(["PENDING", "CONFIRMED", "REJECTED"]).toContain(report.status);
      expect(typeof report.report_key).toBe("string");
      expect(report.report_key.length).toBeGreaterThan(0);
      keys.add(report.report_key);
    }
    expect(keys.size).toBeGreaterThan(0);
    expect(keys.size).toBe(question.reports.length);
  } finally {
    expect((await request.post(`${base}/auth/logout`, { headers })).status()).toBe(200);
  }
});
