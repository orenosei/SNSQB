import { expect, ok, profile, signIn, test } from "./fixtures";
import { goTo, installSocialMock, socialState } from "./social-fixture";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC",
  "base64",
);
const image = (name: string, buffer = png) => ({ name, mimeType: "image/png", buffer });
const words = (count: number) => Array(count).fill("từ").join(" \n");

for (const role of ["STUDENT", "LECTURER"] as const) {
  test(`${role} validates social text at 499, 500 and 501 words and expands a long post once`, async ({ page }) => {
    const state = socialState();
    const existing = state.posts.get(10)!;
    existing.my_reaction = "WOW";
    state.reactions.set("10:101", "WOW");
    await installSocialMock(page, state);
    await page.route("**/api/v1/users/me", route => route.fulfill({ json: ok({ ...profile, role }) }));
    await signIn(page);
    await goTo(page, "/posts/new");
    const composer = page.getByRole("form", { name: "Tạo bài viết" });
    const post = composer.getByRole("textbox", { name: "Nội dung bài viết" });
    const publish = composer.getByRole("button", { name: "Đăng bài", exact: true });
    for (const count of [499, 501, 500]) {
      await post.fill(words(count));
      await expect(post).toHaveAccessibleDescription(new RegExp(`${count}/500 từ`));
      if (count === 501) await expect(publish).toBeDisabled();
      else await expect(publish).toBeEnabled();
    }
    const long = `${words(499)} kết-thúc-bài`;
    await post.fill(long);
    await publish.click();
    await expect(page).toHaveURL("/posts/100");
    expect(state.posts.get(100)?.content).toBe(long);

    await goTo(page, "/my-posts");
    const article = page.getByRole("article", { name: `Bài viết của ${profile.full_name}` });
    const more = article.getByRole("button", { name: "Xem thêm", exact: true });
    await expect(article.getByText(/kết-thúc-bài/)).toHaveCount(0);
    await more.click();
    await expect(article.getByText(/kết-thúc-bài/)).toBeVisible();
    await expect(more).toHaveCount(0);

    await goTo(page, "/posts/10");
    await expect(page.getByRole("link", { name: "Sửa bài viết" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Thích", exact: true, pressed: false }))
      .toHaveAccessibleDescription("Tổng lượt tương tác 1");
    const form = page.getByRole("form", { name: "Viết bình luận", exact: true });
    const comment = form.getByRole("textbox");
    const reply = form.getByRole("button", { name: "Trả lời", exact: true });
    for (const count of [499, 501, 500]) {
      await comment.fill(words(count));
      await expect(comment).toHaveAccessibleDescription(new RegExp(`${count}/500 từ`));
      if (count === 501) await expect(reply).toBeDisabled();
      else await expect(reply).toBeEnabled();
    }
    await reply.click();
    await expect(comment).toHaveValue("");
    expect([...state.comments.values()].some(item => item.content === words(500))).toBe(true);
  });
}

test("validates count, bytes, signatures and animated images before upload", async ({ page }) => {
  await installSocialMock(page, socialState());
  let uploads = 0;
  page.on("request", request => { if (request.url().includes("/medias/upload")) uploads++; });
  await signIn(page);
  await goTo(page, "/posts/new");
  const input = page.getByLabel("Chọn tệp đính kèm");
  await input.setInputFiles(Array.from({ length: 5 }, (_, index) => image(`ảnh-${index}.png`)));
  await expect(page.getByRole("alert")).toContainText("tối đa 4 ảnh");

  const animatedPng = Buffer.concat([png.subarray(0, 8), Buffer.from([0, 0, 0, 8]), Buffer.from("acTL"), png.subarray(8)]);
  const animatedWebp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8X"), Buffer.from([10, 0, 0, 0, 2]), Buffer.alloc(9)]);
  const cases = [
    { file: image("quá-cỡ.png", Buffer.alloc(4_000_001)), error: "tối đa 4 MB" },
    { file: image("trống.png", Buffer.alloc(0)), error: "Tệp đính kèm trống" },
    { file: image("giả.png", Buffer.from("not a png")), error: "hợp lệ" },
    { file: { name: "ảnh.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") }, error: "ảnh tĩnh" },
    { file: image("ảnh.png", animatedPng), error: "ảnh động" },
    { file: { name: "ảnh.webp", mimeType: "image/webp", buffer: animatedWebp }, error: "ảnh động" },
  ];
  for (const { file, error } of cases) {
    await input.setInputFiles(file);
    await expect(page.getByRole("alert")).toContainText(error);
    await page.getByRole("button", { name: "Bỏ tệp chưa tải" }).click();
  }
  expect(uploads).toBe(0);
  await input.setInputFiles([
    image("đúng-biên.png", Buffer.concat([png, Buffer.alloc(4_000_000 - png.length)])),
    ...Array.from({ length: 3 }, (_, index) => image(`hợp-lệ-${index}.png`)),
  ]);
  await expect(page.getByRole("button", { name: /^Gỡ tệp/ })).toHaveCount(4);
  await input.setInputFiles(image("vượt-số-lượng.png"));
  await expect(page.getByRole("alert")).toContainText("tối đa 4 ảnh");
  expect(uploads).toBe(4);
});

test("preserves post drafts on upload and publish failure and can cancel", async ({ page }) => {
  await installSocialMock(page, socialState());
  let multipart = 0;
  await page.route("**/api/v1/medias/upload?purpose=POST", async route => {
    multipart++;
    if (multipart === 1) return route.fulfill({ status: 500, json: { message: "Lỗi tải tệp thử nghiệm" } });
    if (multipart === 2) return route.fulfill({ json: ok({ object_key: "fixture/a.png", url: "https://media.example.test/a.png", media_type: "IMAGE" }) });
    return route.abort();
  });
  await page.route("**/api/v1/posts", route => route.fulfill({ status: 500, json: { message: "Lỗi đăng thử nghiệm" } }));
  await signIn(page);
  await goTo(page, "/posts/new");
  const draft = page.getByRole("textbox", { name: "Nội dung bài viết" });
  const input = page.getByLabel("Chọn tệp đính kèm");
  await draft.fill("Bản nháp cần giữ");
  await input.setInputFiles(image("a.png"));
  await expect(page.getByRole("alert")).toContainText("Đã có lỗi xảy ra. Vui lòng thử lại sau.");
  await expect(draft).toHaveValue("Bản nháp cần giữ");
  await expect(page.getByRole("button", { name: "Gỡ tệp a.png" })).toHaveCount(0);
  await page.getByRole("button", { name: "Thử tải lại" }).click();
  await expect(page.getByRole("button", { name: "Gỡ tệp a.png" })).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/v1/medias/upload?purpose=POST", async route => { await gate; await route.abort(); });
  try {
    await input.setInputFiles(image("hủy.png"));
    await expect(page.getByRole("progressbar", { name: "Tiến độ tải tệp đính kèm" })).toBeVisible();
    await page.getByRole("button", { name: "Hủy tải tệp" }).click();
    const confirmation = page.getByRole("dialog", { name: "Hủy tải tệp?" });
    await confirmation.getByRole("button", { name: "Tiếp tục tải" }).click();
    await expect(page.getByRole("progressbar", { name: "Tiến độ tải tệp đính kèm" })).toBeVisible();
    await page.getByRole("button", { name: "Hủy tải tệp" }).click();
    await confirmation.getByRole("button", { name: "Hủy tải tệp" }).click();
    await expect(page.getByRole("button", { name: "Gỡ tệp hủy.png" })).toHaveCount(0);
  } finally {
    release();
  }
  await page.getByRole("button", { name: "Đăng bài", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Đã có lỗi xảy ra. Vui lòng thử lại sau.");
  await expect(draft).toHaveValue("Bản nháp cần giữ");
  await expect(page.getByRole("button", { name: "Gỡ tệp a.png" })).toBeVisible();
});

test("report checks the evidence signature and reuses its key after a failed report", async ({ page }) => {
  await installSocialMock(page, socialState());
  let uploads = 0;
  let reports = 0;
  await page.route("**/api/v1/report/evidence", route => {
    uploads++;
    return route.fulfill({ json: ok({ key: "fixture/evidence.png" }) });
  });
  await page.route("**/api/v1/report", route => {
    reports++;
    expect(route.request().postDataJSON()).toMatchObject({
      target_type: "POST", target_id: 10, description: "Mô tả test", evidence_keys: ["fixture/evidence.png"],
    });
    return reports === 1
      ? route.fulfill({ status: 500, json: { message: "Thử gửi báo cáo lại" } })
      : route.fulfill({ json: ok({ report_id: 1 }) });
  });
  await signIn(page);
  await goTo(page, "/posts/10");
  await page.getByRole("button", { name: "Báo cáo", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByLabel("Ảnh bằng chứng", { exact: true });
  const send = dialog.getByRole("button", { name: "Gửi báo cáo" });
  await input.setInputFiles(image("giả.png", Buffer.from("wrong bytes")));
  await expect(dialog.getByRole("alert")).toContainText("hợp lệ");
  await expect(send).toBeDisabled();
  expect(uploads).toBe(0);
  await input.setInputFiles(image("bằng-chứng.png"));
  await expect(dialog.getByAltText("Xem trước ảnh bằng chứng")).toBeVisible();
  await dialog.getByLabel("Mô tả thêm").fill("Mô tả test");
  await send.click();
  await expect(dialog.getByRole("alert")).toContainText("Đã có lỗi xảy ra. Vui lòng thử lại sau.");
  await expect(dialog.getByLabel("Mô tả thêm")).toHaveValue("Mô tả test");
  await send.click();
  await expect(page.getByText("Đã gửi báo cáo")).toBeVisible();
  expect(uploads).toBe(1);
});
