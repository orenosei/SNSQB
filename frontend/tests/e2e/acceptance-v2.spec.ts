import { test, expect, ok, profile, signIn } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";
import { academicState, installAcademicMock } from "./academic-fixture";

test("WEB rotates an HttpOnly refresh cookie after expiry without sending a token body", async ({ page }) => {
  const cookie = "refreshToken=fixture-web-refresh; Path=/api/v1/auth; HttpOnly; SameSite=Strict";
  await page.route("**/api/v1/auth/login", route => route.fulfill({
    headers: { "set-cookie": cookie },
    json: ok({ access_token: "expired-access", refresh_token: null, account_state: "ACTIVE" }),
  }));
  let refreshes = 0;
  await page.route("**/api/v1/auth/refresh", async route => {
    refreshes++;
    expect(route.request().postData()).toBeNull();
    expect(await route.request().headerValue("cookie")).toContain("refreshToken=fixture-web-refresh");
    return route.fulfill({ json: ok({ access_token: "renewed-access", refresh_token: null }) });
  });
  await page.route("**/api/v1/users/me", async route =>
    (await route.request().headerValue("authorization")) === "Bearer renewed-access"
      ? route.fulfill({ json: ok(profile) })
      : route.fulfill({ status: 401, json: { code: "TOKEN_INVALID_OR_EXPIRED" } }),
  );
  await signIn(page);
  await expect(page.getByRole("heading", { name: profile.full_name })).toBeVisible();
  expect(refreshes).toBe(1);
  expect(await page.evaluate(() => document.cookie)).not.toContain("fixture-web-refresh");
});

test("large social video uploads directly and is attached only after storage verification", async ({ page }) => {
  const state = socialState();
  await installSocialMock(page, state);
  const size = 4 * 1024 ** 2 + 1;
  const url = "https://media.example.test/videos/social.mp4";
  let verified = false;
  await page.route("**/api/v1/medias/presign", route => {
    expect(route.request().postDataJSON()).toEqual({
      files: [{ file_name: "social.mp4", file_size: size, content_type: "video/mp4", purpose: "POST" }],
    });
    return route.fulfill({ json: ok({ presigned_urls: [{
      object_key: "videos/social.mp4", upload_url: "https://storage.example.test/signed", public_url: url,
    }] }) });
  });
  await page.route("https://storage.example.test/signed", async route => {
    expect(route.request().method()).toBe("PUT");
    expect(route.request().postDataBuffer()?.length).toBe(size);
    expect(await route.request().headerValue("authorization")).toBeNull();
    expect(await route.request().headerValue("cookie")).toBeNull();
    return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("**/api/v1/medias/verify", route => {
    expect(route.request().postDataJSON()).toEqual({ urls: [url] });
    return route.fulfill({ json: ok({ missing_urls: verified ? [] : [url] }) });
  });
  await signIn(page);
  await goTo(page, "/posts/new");
  const input = page.getByLabel("Chọn tệp đính kèm", { exact: true });
  const video = { name: "social.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(size) };
  const draft = page.getByLabel("Nội dung bài viết", { exact: true });
  await draft.fill("Giữ bản nháp video");
  const firstVerify = page.waitForResponse("**/api/v1/medias/verify");
  await input.setInputFiles(video);
  await firstVerify;
  await expect(page.getByRole("alert")).toContainText("chưa xác minh được video");
  await expect(page.getByRole("button", { name: "Gỡ tệp social.mp4" })).toHaveCount(0);
  await expect(draft).toHaveValue("Giữ bản nháp video");
  await expect(page.getByRole("button", { name: "Đăng bài", exact: true })).toBeDisabled();
  verified = true;
  const retryVerify = page.waitForResponse("**/api/v1/medias/verify");
  await page.getByRole("button", { name: "Thử tải lại" }).click();
  await retryVerify;
  await expect(page.getByRole("button", { name: "Gỡ tệp social.mp4" })).toBeVisible();
  const post = page.waitForRequest("**/api/v1/posts");
  await page.getByRole("button", { name: "Đăng bài", exact: true }).click();
  expect((await post).postDataJSON()).toMatchObject({
    media_urls: [{ key: "videos/social.mp4", type: "VIDEO", size }],
  });
  await expect(page).toHaveURL("/posts/100");
});

test("lecture retry trusts the confirmed part from GET and completes without reupload", async ({ page }) => {
  await installSocialMock(page, socialState());
  await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role: "LECTURER" }) }));
  await page.route("**/api/v1/subjects", route => route.fulfill({ json: ok([{ subject_id: 7, name: "Môn thử" }]) }));
  let starts = 0;
  let statusReads = 0;
  let uploads = 0;
  await page.route("**/api/v1/lecturer/medias/lecture-uploads/**", route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/parts/1"))
      return route.fulfill({ json: ok({ upload_url: "https://storage.example.test/lecture" }) });
    if (pathname.endsWith("/complete"))
      return route.fulfill({ json: ok({ key: "lecture.mp4", type: "VIDEO", url: "https://media.example.test/lecture.mp4" }) });
    if (route.request().method() === "PUT") {
      starts++;
      return route.fulfill({ json: ok({ part_size: 64, uploaded_parts: [] }) });
    }
    expect(route.request().method()).toBe("GET");
    statusReads++;
    return route.fulfill({ json: ok({ part_size: 64, uploaded_parts: [1] }) });
  });
  await page.route("https://storage.example.test/lecture", route => {
    uploads++;
    return route.fulfill({ status: 503, headers: { "access-control-allow-origin": "*" } });
  });
  await signIn(page);
  await goTo(page, "/posts/new?type=video");
  await page.getByLabel("Chọn tệp đính kèm").setInputFiles({
    name: "lecture.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(10),
  });
  await page.getByRole("button", { name: "Thử tải tiếp" }).click();
  await expect(page.getByRole("button", { name: "Gỡ tệp lecture.mp4" })).toBeVisible();
  expect([starts, statusReads, uploads]).toEqual([1, 1, 1]);
});

const socialSurfaces = [
  ["/", "Trang chủ"], ["/posts/new", "Tạo bài viết mới"], ["/posts/10", "Bài viết"],
  ["/my-posts", "Bài viết của bạn"], ["/friends", "Kết nối của bạn"],
  ["/users/202", "Trang cá nhân"], ["/search", "Khám phá & Tìm kiếm"],
  ["/chat", "Tin nhắn"], ["/notifications", "Thông báo"],
  ["/notifications/1", "Chi tiết thông báo"], ["/comments/1", "Chuỗi bình luận"],
  ["/settings/notifications", "Cài đặt thông báo"], ["/settings/password", "Đổi mật khẩu"],
  ["/settings/devices", "Thiết bị đăng nhập"], ["/settings/account-deletion", "Xóa tài khoản"],
  ["/settings/profile", "Chỉnh sửa hồ sơ"], ["/me", "Hồ sơ của bạn"],
  ["/videos", "Video bài giảng"], ["/rewards?tab=games", "Hoạt động & Thành tích"],
  ["/badges", "Huy hiệu"], ["/badges?tab=mine", "Huy hiệu"], ["/badges/1", "Chi tiết huy hiệu"],
  ["/users/202/badges", "Huy hiệu của người dùng"], ["/cosmetics", "Vật phẩm trang trí"],
  ["/rewards?tab=leaderboard", "Hoạt động & Thành tích"],
] as const;

test("social and settings surfaces fit both themes at the project viewport", async ({ page }) => {
  test.setTimeout(150_000);
  await installSocialMock(page, socialState());
  const reads: Record<string, unknown> = {
    "/conversations": { items: [] }, "/conversations/group/invitations": { items: [] },
    "/conversations/presence": [], "/settings/push": {}, "/devices": [],
    "/users/me/deletion": null, "/video-posts": { items: [] },
    "/games/prediction/active-session": {}, "/games/my-predictions": { contents: [] },
    "/sessions/my-enrolled-course-classes": [], "/sessions/my-submissions": { contents: [] }, "/subjects": [],
    "/badges": [{ badge_id: 1, name: "Huy hiệu test" }],
    "/badges/me": [], "/badges/users/202": [], "/badges/1": { badge_id: 1, name: "Huy hiệu test" },
    "/games/leaderboard": { entries: [] },
    "/cosmetics/shop": { items: [] }, "/cosmetics/my-inventory": {},
    "/notifications/1": { notification_id: 1, title: "Thông báo test" },
    "/comments/1/context": [{ comment_id: 1, target_type: "POST", target_id: 10, content: "Thảo luận test" }],
  };
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname.slice("/api/v1".length);
    if (route.request().method() === "GET" && Object.hasOwn(reads, path))
      return route.fulfill({ json: ok(reads[path]) });
    return route.fallback();
  });
  await verifySurfaces(page, socialSurfaces);
});

for (const role of ["STUDENT", "LECTURER"] as const) {
  test(`academic surfaces fit both themes for ${role}`, async ({ page }) => {
    test.setTimeout(150_000);
    await installAcademicMock(page, academicState(), role);
    await page.route("**/api/v1/sessions/practice-catalog?*", route => route.fulfill({ json: ok({ contents: [] }) }));
    await page.route("**/api/v1/lecturer/course-classes/100**", route => route.fulfill({
      json: ok(route.request().url().includes("/students") ? [] : {
        course_class_id: 100, class_code: "171146", subject_id: 10, lecturer_id: 303,
      }),
    }));
    await verifySurfaces(page, [
      ["/question-bank", "Tìm câu hỏi hoặc bộ câu hỏi", "textbox"], ["/practice-catalog", "Tìm bộ luyện tập", "textbox"],
      ["/practice/50", "Luyện tập"], ["/submissions", "Bộ câu hỏi của tôi"],
      ["/submissions/new", "Tạo bộ câu hỏi"],
      ...(role === "STUDENT" ? [
        ["/submissions/60", "Chi tiết bộ câu hỏi"], ["/submissions/60/edit", "Chỉnh sửa bộ câu hỏi"],
      ] as const : [
        ["/lecturer/reviews", "Duyệt câu hỏi"], ["/lecturer/reviews/70", "Duyệt phiên #70"],
        ["/lecturer/course-classes", "Lớp học phần"], ["/lecturer/course-classes/100", "171146"],
        ["/lecturer/topics", "Quản lý chủ đề"], ["/lecturer/exams", "Đề thi của tôi"],
        ["/lecturer/exams/80", "Chi tiết đề thi"], ["/lecturer/exams/new", "Tạo đề thi tự động"],
      ] as const),
    ]);
  });
}

async function verifySurfaces(page: import("@playwright/test").Page, routes: readonly (readonly [string, string, ("heading" | "textbox")?])[]) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("snsqb.theme", "system"));
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    // Reload reads the chosen theme and creates an independent memory-only session.
    await signIn(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const mutedContrast = await page.evaluate(() => {
      const tokens = getComputedStyle(document.documentElement);
      function luminance(token: string) {
        const hex = tokens.getPropertyValue(token).trim();
        const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
          .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      }
      const foreground = luminance("--x-text-muted");
      return Math.min(...["--x-bg", "--x-surface", "--x-surface-input"].map(token => {
        const background = luminance(token);
        return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05);
      }));
    });
    expect(mutedContrast, `Muted text contrast in ${theme}`).toBeGreaterThanOrEqual(4.5);
    for (const [path, title, role = "heading"] of routes) {
      await goTo(page, path);
      await expect(page.getByRole("main").getByRole(role, { name: title, exact: true }).first()).toBeVisible();
      for (const width of [320, 393, 699, 700, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.soft.poll(() => page.evaluate(() => {
          const main = document.querySelector("main");
          return document.documentElement.scrollWidth <= innerWidth &&
            !!main && main.getBoundingClientRect().width > 0 &&
            main.getBoundingClientRect().right <= innerWidth + 1;
        }), { message: `${path}, ${theme}, ${width}px`, timeout: 800 }).toBe(true);
      }
    }
  }
  expect(errors).toEqual([]);
}

test("AI refine exposes the audit and applies only the saved and acknowledged proposal", async ({ page }) => {
  const state = academicState();
  await installAcademicMock(page, state, "LECTURER");
  await page.route("**/api/v1/questions/701/ai-refine", route => {
    expect(route.request().postDataJSON()).toEqual({ prompt: "Làm rõ ngữ cảnh" });
    return route.fulfill({ json: ok({
      edit_log_id: 22,
      suggested_question: { question_id: 701, content: "Câu hỏi đã làm rõ", options: [{ key: "A", text: "Đáp án", is_correct: true }] },
      hallucination_audit: { confidence_score: 0.9, is_hallucinated: false },
    }) });
  });
  let applied = 0;
  await page.route("**/api/v1/questions/701/ai-apply", route => {
    applied++;
    expect(route.request().postDataJSON()).toEqual({
      edit_log_id: 22, approve: true, audit_acknowledged: true,
    });
    state.sessions.get(70)!.questions[0].content = "Câu hỏi đã làm rõ";
    return route.fulfill({ json: ok({ question_id: 701, status: "APPLIED" }) });
  });
  await signIn(page);
  await goTo(page, "/lecturer/reviews/70");
  await page.getByRole("button", { name: "Mở phiên và bắt đầu duyệt" }).click();
  await page.getByRole("button", { name: "Tinh chỉnh bằng AI", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Tinh chỉnh câu hỏi bằng AI" });
  await dialog.getByRole("textbox", { name: "Yêu cầu tinh chỉnh" }).fill("Làm rõ ngữ cảnh");
  await dialog.getByRole("button", { name: "Tạo đề xuất" }).click();
  await expect(dialog.getByText("Câu hỏi đã làm rõ")).toBeVisible();
  await expect(dialog.getByText(/Độ tin cậy/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Áp dụng đề xuất" })).toBeDisabled();
  await dialog.getByRole("checkbox", { name: "Tôi đã đọc đề xuất và kết quả kiểm định." }).check();
  await dialog.getByRole("button", { name: "Áp dụng đề xuất" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("article").getByText("Câu hỏi đã làm rõ")).toBeVisible();
  expect(applied).toBe(1);
});
