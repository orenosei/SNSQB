import { expect, test } from "@playwright/test";

const enabled =
  !!process.env.SNSQB_TEST_EMAIL && !!process.env.SNSQB_TEST_PASSWORD;

test.describe("Real STOMP connection", () => {
  test.skip(
    !enabled || !process.env.SNSQB_REALTIME_E2E_ORIGIN,
    "Backend chặn CORS từ Vite local; cần origin frontend được backend cho phép để chạy STOMP thật.",
  );

  test("connects through SockJS and subscribes after login", async ({
    page,
  }) => {
    let connected = false;
    let subscribed = false;
    page.on("websocket", socket => {
      if (!new URL(socket.url()).pathname.includes("/ws/")) return;
      socket.on("framereceived", frame => {
        if (frame.payload.toString().includes("CONNECTED")) connected = true;
      });
      socket.on("framesent", frame => {
        const payload = frame.payload.toString();
        if (payload.includes("SUBSCRIBE") && payload.includes("destination:/user/queue/messages"))
          subscribed = true;
      });
    });
    const origin = process.env.SNSQB_REALTIME_E2E_ORIGIN!;
    await page.goto(new URL("/login", origin).href);
    await page.getByLabel("Email", { exact: true }).fill(process.env.SNSQB_TEST_EMAIL!);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(process.env.SNSQB_TEST_PASSWORD!);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(new URL("/me", origin).href);

    try {
      await page.getByRole("link", { name: "Tin nhắn", exact: true }).click();
      await expect.poll(() => ({ connected, subscribed }), {
        timeout: 15_000,
      }).toEqual({ connected: true, subscribed: true });
    } finally {
      await page.getByRole("button", { name: "Tùy chọn tài khoản" }).click();
      const logout = page.waitForResponse(response => response.url().endsWith("/api/v1/auth/logout"));
      await page.getByRole("menuitem", { name: "Đăng xuất", exact: true }).click();
      await logout;
    }
  });
});
