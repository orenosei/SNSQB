import type { Page, WebSocketRoute } from "@playwright/test";
import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo } from "./social-fixture";

function installBroker(page: Page, onFrame: (frame: string) => void) {
  const sockets: WebSocketRoute[] = [];
  const subscriptions = new Map<WebSocketRoute, Map<string, string>>();
  function deliver(destination: string, payload: object) {
    const socket = sockets.at(-1);
    const subscription = socket && subscriptions.get(socket)?.get(destination);
    if (socket && subscription) {
      socket.send("a" + JSON.stringify([
        `MESSAGE\nsubscription:${subscription}\nmessage-id:test-1\ndestination:${destination}\n\n${JSON.stringify(payload)}\0`,
      ]));
    }
  }
  const ready = Promise.all([
    page.route("**/ws/info?**", (route) => route.fulfill({
      headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:4173", "Access-Control-Allow-Credentials": "true" },
      json: { websocket: true, cookie_needed: false, origins: ["*:*"], entropy: 1 },
    })),
    page.routeWebSocket(/\/ws\/\d+\/[^/]+\/websocket$/, (socket) => {
      sockets.push(socket);
      const subscribed = new Map<string, string>();
      subscriptions.set(socket, subscribed);
      socket.send("o");
      socket.onMessage((data) => {
        for (const frame of JSON.parse(data.toString()) as string[]) {
          onFrame(frame);
          if (frame.startsWith("CONNECT\n"))
            socket.send("a" + JSON.stringify(["CONNECTED\nversion:1.2\nheart-beat:0,0\n\n\0"]));
          if (frame.startsWith("SUBSCRIBE\n")) {
            const destination = frame.match(/^destination:(.*)$/m)?.[1];
            const id = frame.match(/^id:(.*)$/m)?.[1];
            if (destination && id) subscribed.set(destination, id);
          }
          if (frame.startsWith("UNSUBSCRIBE\n")) {
            const id = frame.match(/^id:(.*)$/m)?.[1];
            for (const [destination, sub] of subscribed) if (sub === id) subscribed.delete(destination);
          }
        }
      });
    }),
  ]);
  return { ready, sockets, deliver };
}

const chat = { conversation_id: 7, type: "DIRECT", display_name: "Hội thoại fixture", unread_count: 2 };
const older = { conversation_id: 8, type: "DIRECT", display_name: "Hội thoại trang hai" };
const message = (id: number, sender: number, content: string) => ({
  message_id: id, sender_id: sender, content, message_type: "TEXT",
  created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, id)).toISOString(),
});

test("opaque conversation cursor, overlapping history and both delete scopes", async ({ page }) => {
  const queryLog: URLSearchParams[] = [];
  const scopes: string[] = [];
  let history = [message(71, 202, "Tin người nhận"), message(72, 101, "Tin của mình")];
  await page.route("**/api/v1/conversations?**", (route) => {
    const query = new URL(route.request().url()).searchParams;
    queryLog.push(query);
    return route.fulfill({ json: ok(query.has("cursor")
      ? { items: [chat, older], next_cursor: null }
      : { items: [chat], next_cursor: "2026-11-19T00:00:00Z|7" }) });
  });
  await page.route("**/api/v1/conversations/7/messages?**", (route) => {
    const after = new URL(route.request().url()).searchParams.get("after");
    return route.fulfill({ json: ok({
      conversation_id: 7,
      messages: after === "71" ? [
        ...Array.from({ length: 24 }, (_, index) => message(40 + index, 202, `Dòng lịch sử ${index}`)),
        message(70, 202, "Tin lịch sử"), ...history.filter(m => m.message_id === 71),
      ] : history,
      pagination: { after: 71, has_next: !after },
    }) });
  });
  await page.route("**/api/v1/conversations/presence?**", (route) => route.fulfill({
    json: ok([{ conversation_id: 7, active: true }]),
  }));
  await page.route("**/api/v1/messages/*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").at(-1));
    const { scope } = route.request().postDataJSON();
    scopes.push(scope);
    history = scope === "ME" ? history.filter(m => m.message_id !== id) :
      history.map(m => m.message_id === id ? { ...m, content: "", revoked: true } : m);
    return route.fulfill({ json: ok({ message_id: id, scope }) });
  });
  await signIn(page);
  await goTo(page, "/chat");
  await page.getByRole("button", { name: "Xem thêm", exact: true }).click();
  await expect(page.getByRole("button", { name: "Hội thoại trang hai" })).toBeVisible();
  const cursor = queryLog.find(item => item.has("cursor"));
  expect(cursor?.get("cursor")).toBe("2026-11-19T00:00:00Z|7");
  expect(cursor?.has("after")).toBe(false);
  await expect(page.getByRole("button", { name: /Hội thoại fixture/ })).toHaveCount(1);
  await page.getByRole("button", { name: /Hội thoại fixture/ }).click();
  await page.getByRole("button", { name: "Xem tin nhắn cũ" }).click();
  await expect(page.getByText("Tin lịch sử", { exact: true })).toBeVisible();
  await expect(page.getByText("Tin người nhận", { exact: true })).toHaveCount(1);
  await expect.poll(() => page.locator(".x-chat-messages").evaluate(element => element.scrollTop)).toBeGreaterThan(0);

  const received = page.locator(".x-chat-msg-row").filter({ hasText: "Tin người nhận" });
  await expect(received.getByRole("button", { name: "Thu hồi tin nhắn" })).toHaveCount(0);
  await received.getByRole("button", { name: "Xóa tin nhắn phía tôi" }).press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Xóa phía tôi" }).click();
  await expect(page.getByText("Tin người nhận", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Thu hồi tin nhắn" }).press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Thu hồi", exact: true }).click();
  await expect(page.getByText("Tin nhắn đã được thu hồi", { exact: true })).toBeVisible();
  expect(scopes).toEqual(["ME", "EVERYONE"]);
});

test("STOMP reconnect refreshes credentials and restores exactly one subscription per destination", async ({ page }) => {
  const frames: string[] = [];
  const broker = installBroker(page, (frame) => frames.push(frame));
  await broker.ready;
  let expired = false;
  let denied = false;
  let history = [message(71, 202, "Tin đến qua realtime")];
  await page.route("**/api/v1/users/me", (route) => route.fulfill(expired &&
    route.request().headers().authorization !== "Bearer refreshed-access"
    ? { status: 401, json: { code: "TOKEN_INVALID_OR_EXPIRED" } }
    : { json: ok(profile) }));
  await page.route("**/api/v1/conversations**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/presence")) return route.fulfill({ json: ok([]) });
    if (path.endsWith("/messages")) return route.fulfill(denied
      ? { status: 403, json: { code: "FORBIDDEN", message: "Hội thoại bị chặn" } }
      : { json: ok({ messages: history, pagination: { has_next: false } }) });
    return route.fulfill({ json: ok({ items: [chat], next_cursor: null }) });
  });
  await signIn(page);
  await goTo(page, "/chat?id=7");
  const composer = page.getByLabel("Nội dung tin nhắn");
  const send = page.getByRole("button", { name: "Gửi tin nhắn", exact: true });
  const frameCount = (destination: string) =>
    frames.filter(frame => frame.includes(`destination:${destination}\n`)).length;
  await expect.poll(() => frameCount("/topic/conv.7.typing")).toBe(1);
  await expect.poll(() => frameCount("/app/chat.read")).toBe(1);
  broker.deliver("/topic/conv.7.typing", { event_type: "TYPING_STATUS", conversation_id: "7", user_id: "202", is_typing: true });
  await expect(page.getByLabel("Đang soạn tin", { exact: true })).toBeVisible();
  broker.deliver("/topic/conv.7.typing", { event_type: "TYPING_STATUS", conversation_id: "7", user_id: "202", is_typing: false });
  await expect(page.getByLabel("Đang soạn tin", { exact: true })).toBeHidden();
  await composer.fill("Nội dung fixture");
  await expect.poll(() => frameCount("/app/chat.typing")).toBe(1);
  await send.click();
  await expect.poll(() => frameCount("/app/chat.send")).toBe(1);
  expired = true;
  await broker.sockets.at(-1)!.close({ code: 1011, reason: "fixture reconnect" });
  await expect(send).toBeDisabled();
  await expect.poll(() => frameCount("/topic/conv.7.typing"), { timeout: 10000 }).toBe(2);
  expect(frameCount("/user/queue/messages")).toBe(2);
  expect(frames.filter(frame => frame.startsWith("CONNECT\n")).at(-1)).toContain("Bearer refreshed-access");
  expect(frameCount("/app/chat.send")).toBe(1);
  await expect(composer).toHaveValue("Nội dung fixture");

  history = [...history, message(72, 101, "Nội dung fixture")];
  const incoming = { event_type: "NEW_MESSAGE", conversation_id: 7, message_id: 72, sender: { user_id: 101 } };
  broker.deliver("/user/queue/messages", incoming);
  broker.deliver("/user/queue/messages", incoming);
  await expect(composer).toHaveValue("");
  await expect(page.getByText("Nội dung fixture", { exact: true })).toHaveCount(1);
  broker.deliver("/user/queue/messages", { event_type: "MESSAGE_READ", conversation_id: 7, message_id: 72, reader: { user_id: 202 } });
  await expect(page.getByText("Đã đọc", { exact: true })).toBeVisible();
  denied = true;
  broker.deliver("/user/queue/messages", { event_type: "NEW_MESSAGE", conversation_id: 7, message_id: 73 });
  await expect(page.getByText("Nội dung fixture", { exact: true })).toHaveCount(0);
  await expect(composer).toBeDisabled();
  expect(frameCount("/app/chat.send")).toBe(1);
});

test("two isolated chat clients reconcile send, ME, EVERYONE and block/unblock", async ({ page, browser }) => {
  const peerContext = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  const peer = await peerContext.newPage();
  const users = [101, 202] as const;
  const hidden = { 101: new Set<number>(), 202: new Set<number>() };
  let blocked = false;
  let seed = 76;
  let history = [message(70, 202, "Tin từ giảng viên")];
  let broadcast: (payload: object) => void = () => {};
  const brokerA = installBroker(page, receive(101));
  const brokerB = installBroker(peer, receive(202));
  broadcast = (payload) => {
    brokerA.deliver("/user/queue/messages", payload);
    brokerB.deliver("/user/queue/messages", payload);
  };
  function receive(user: number) {
    return (frame: string) => {
      if (!frame.includes("destination:/app/chat.send\n") || blocked) return;
      const payload = JSON.parse(frame.split("\n\n")[1].replace(/\0$/, ""));
      const stored = message(seed++, user, payload.content);
      history.push(stored);
      broadcast({ event_type: "NEW_MESSAGE", conversation_id: 7, message_id: stored.message_id });
    };
  }
  try {
    await Promise.all([brokerA.ready, brokerB.ready]);
    for (const [surface, user] of [[page, users[0]], [peer, users[1]]] as const) {
      await surface.route("**/api/v1/**", (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace("/api/v1", "");
        if (path === "/auth/login")
          return route.fulfill({ json: ok({ access_token: `mock-user-${user}`, account_state: "ACTIVE" }) });
        if (path === "/users/me")
          return route.fulfill({ json: ok({ ...profile, user_id: user, role: user === 101 ? "STUDENT" : "LECTURER" }) });
        if (path === "/notifications") return route.fulfill({ json: ok({ items: [] }) });
        if (path === "/conversations") return route.fulfill({ json: ok({ items: [chat], next_cursor: null }) });
        if (path === "/conversations/presence") return route.fulfill({ json: ok([]) });
        if (path === "/conversations/7/messages") return route.fulfill(blocked
          ? { status: 403, json: { code: "FORBIDDEN", message: "Hội thoại bị chặn" } }
          : { json: ok({ messages: history.filter(item => !hidden[user].has(item.message_id)) }) });
        if (path.startsWith("/messages/")) {
          const id = Number(path.split("/").at(-1));
          const scope = route.request().postDataJSON().scope;
          if (scope === "ME") hidden[user].add(id);
          else {
            history = history.map(item => item.message_id === id ?
              { ...item, content: "", revoked: true } : item);
            broadcast({ conversation_id: 7, message_id: id, event_type: "MESSAGE_REVOKED" });
          }
          return route.fulfill({ json: ok({ message_id: id, scope }) });
        }
        return route.fallback();
      });
      // The broad route above falls through to these isolated SockJS rules.
      await signIn(surface);
      await goTo(surface, "/chat?id=7");
      await expect(surface.getByText("Tin từ giảng viên", { exact: true })).toBeVisible();
    }
    const send = page.getByRole("button", { name: "Gửi tin nhắn", exact: true });
    await page.getByLabel("Nội dung tin nhắn").fill("Tin từ sinh viên");
    await send.click();
    await expect(peer.getByText("Tin từ sinh viên", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("");
    await page.locator(".x-chat-msg-row").filter({ hasText: "Tin từ sinh viên" })
      .getByRole("button", { name: "Thu hồi tin nhắn" }).press("Enter");
    await page.getByRole("dialog").getByRole("button", { name: "Thu hồi", exact: true }).click();
    await expect(peer.getByText("Tin nhắn đã được thu hồi", { exact: true })).toBeVisible();
    await expect(page.getByText("Tin nhắn đã được thu hồi", { exact: true })).toBeVisible();

    await page.locator(".x-chat-msg-row").filter({ hasText: "Tin từ giảng viên" })
      .getByRole("button", { name: "Xóa tin nhắn phía tôi" }).press("Enter");
    await page.getByRole("dialog").getByRole("button", { name: "Xóa phía tôi" }).click();
    await expect(page.getByText("Tin từ giảng viên", { exact: true })).toHaveCount(0);
    await expect(peer.getByText("Tin từ giảng viên", { exact: true })).toBeVisible();

    blocked = true;
    broadcast({ conversation_id: 7, event_type: "FIXTURE_ACCESS_CHANGE" });
    await expect(page.getByLabel("Nội dung tin nhắn")).toBeDisabled();
    await expect(peer.getByLabel("Nội dung tin nhắn")).toBeDisabled();
    blocked = false;
    broadcast({ conversation_id: 7, event_type: "FIXTURE_ACCESS_CHANGE" });
    await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
    await expect(peer.getByLabel("Nội dung tin nhắn")).toBeEnabled();
    await expect(page.getByText("Tin từ giảng viên", { exact: true })).toHaveCount(0);
  } finally {
    await peerContext.close();
  }
});

test("media stays separate and a reply timeout keeps the original draft without resending", async ({ page }, info) => {
  const published: Record<string, unknown>[] = [];
  const broker = installBroker(page, frame => {
    if (frame.includes("destination:/app/chat.send\n"))
      published.push(JSON.parse(frame.split("\n\n")[1].replace(/\0$/, "")));
  });
  await broker.ready;
  for (const [shape, width, height] of [["portrait", 150, 300], ["landscape", 420, 200]] as const) {
    await page.route(`**/${shape}.png`, route => route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#167fba"/><circle cx="50%" cy="50%" r="25" fill="#e5f4ff"/></svg>`,
    }));
  }
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "dark"));
  const pictures = ["portrait", "landscape"].map((shape, index) => ({
    ...message(76 + index, index ? 202 : 101, `ten-rat-dai-cua-anh-${shape}.png`),
    message_type: "IMAGE", media_urls: [`http://127.0.0.1:4173/${shape}.png`],
  }));
  await page.route("**/api/v1/conversations**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/presence")) return route.fulfill({ json: ok([]) });
    if (path.endsWith("/messages")) return route.fulfill({ json: ok({ messages: [
      message(71, 202, "Mình gửi tài liệu nhé"), ...pictures,
    ] }) });
    return route.fulfill({ json: ok({ items: [chat, { ...older, type: "GROUP", member_count: 3 }], next_cursor: null }) });
  });
  await signIn(page);
  await goTo(page, "/chat?id=7");
  const images = page.getByRole("button", { name: "Mở ảnh đính kèm" });
  await expect(images).toHaveCount(2);
  await expect(page.getByText(/ten-rat-dai-cua-anh/)).toHaveCount(0);
  await expect(images.first().locator("img")).toHaveCSS("object-fit", "contain");
  await expect.poll(async () => {
    const sizes = await images.evaluateAll(items => items.map(item => item.getBoundingClientRect().width));
    return sizes[0] < sizes[1];
  }).toBe(true);
  await images.first().click();
  await expect(page.getByRole("dialog", { name: "Ảnh đính kèm" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["image preview"], "preview.png", { type: "image/png" }));
    document.querySelector(".x-chat-compose textarea")?.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
  });
  await expect(page.getByAltText("Ảnh sẽ gửi")).toHaveAttribute("src", /^blob:/);
  await page.route("**/api/v1/medias/upload?purpose=CHAT", route => route.fulfill({ status: 413, json: { code: "FILE_TOO_LARGE" } }));
  const send = page.getByRole("button", { name: "Gửi tin nhắn" });
  await expect(send).toBeEnabled();
  await send.click();
  await expect(page.locator(".x-chat-footer").getByRole("alert")).toBeVisible();
  await expect(page.getByAltText("Ảnh sẽ gửi")).toBeVisible();
  expect(published).toHaveLength(0);
  await page.getByRole("button", { name: "Bỏ tệp preview.png" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Bỏ tệp", exact: true }).click();
  const row = page.locator(".x-chat-msg-row").filter({ hasText: "Mình gửi tài liệu nhé" });
  await row.getByRole("button", { name: "Trả lời tin nhắn" }).press("Enter");
  const composer = page.getByRole("textbox", { name: "Nội dung tin nhắn" });
  await composer.fill("Cảm ơn bạn");
  await composer.press("Shift+Enter");
  await composer.press("End");
  await composer.pressSequentially("Mình xem nhé");
  await expect(page.getByRole("button", { name: "Gửi tin nhắn" })).toBeEnabled();
  await composer.press("Enter");
  await expect.poll(() => published).toMatchObject([{ reply_to_message_id: 71, content: "Cảm ơn bạn\nMình xem nhé" }]);
  await expect(page.getByText("Chưa xác nhận được")).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("button", { name: "Giữ bản soạn để chỉnh sửa" })).toBeInViewport();
  await expect(composer).toHaveValue("Cảm ơn bạn\nMình xem nhé");
  expect(published).toHaveLength(1);
  if (process.env.SNSQB_CHAT_SCREENSHOTS)
    await page.screenshot({ path: `/tmp/snsqb-chat-${info.project.name}.png`, animations: "disabled" });
});
