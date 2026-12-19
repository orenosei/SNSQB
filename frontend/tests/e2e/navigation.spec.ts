import { test, expect, signIn, openNavigation } from "./fixtures";
import { academicState, installAcademicMock } from "./academic-fixture";

const desktopLinks = ["/", "/search", "/question-bank", "/notifications", "/chat", "/friends", "/rewards"];
const dockLinks = ["/", "/search", "/question-bank", "/notifications", "/chat"];
const lecturerLinks = ["/lecturer/reviews", "/lecturer/exams", "/lecturer/topics", "/lecturer/course-classes"];

for (const role of ["STUDENT", "LECTURER"] as const) {
  test(`rail and drawer keep order, current route and focus across workspaces for ${role}`, async ({ page }) => {
    await installAcademicMock(page, academicState(), role);
    await signIn(page);
    const mobile = page.viewportSize()!.width <= 699;
    const isLecturer = role === "LECTURER";
    const expected = mobile ? [
      "/", "/search", "/my-posts", "/friends", "/chat", "/notifications",
      "/question-bank", "/practice-catalog", "/submissions", "/videos",
      ...(isLecturer ? lecturerLinks : []),
      "/me", "/rewards", "/badges", "/cosmetics", "/settings/devices", "/settings/notifications",
    ] : [...desktopLinks, ...(isLecturer ? ["/lecturer/reviews"] : []), "/me"];
    const nav = mobile
      ? page.getByRole("navigation", { name: "Điều hướng đầy đủ" })
      : page.getByRole("navigation", { name: "Menu điều hướng" });
    const rail = page.getByRole("complementary", { name: "Điều hướng chính" });
    const links = nav.getByRole("link");
    const layout = () => links.evaluateAll(elements => elements.map(element => ({
      href: element.getAttribute("href"),
      top: (element as HTMLElement).offsetTop,
    })));

    for (const destination of ["/question-bank", "/notifications", ...(isLecturer ? ["/lecturer/reviews"] : [])]) {
      if (mobile) await openNavigation(page);
      await expect(links).toHaveCount(expected.length);
      expect((await layout()).map(link => link.href)).toEqual(expected);
      const initialLayout = await layout();
      const target = nav.locator(`a[href="${destination}"]`);
      await target.scrollIntoViewIfNeeded();
      const initialScroll = mobile ? 0 : await rail.evaluate(element => element.scrollTop);
      await target.click();
      await expect(page).toHaveURL(destination);
      if (mobile) await openNavigation(page);
      await expect(nav.locator(`a[href="${destination}"]`)).toHaveAttribute("aria-current", "page");
      expect(await layout()).toEqual(initialLayout);
      if (mobile) {
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog", { name: "Điều hướng SNSQB" })).not.toBeVisible();
        await expect(page.getByRole("button", { name: "Mở điều hướng" })).toBeFocused();
      } else {
        await expect.poll(() => rail.evaluate(element => element.scrollTop)).toBe(initialScroll);
      }
    }
  });
}

test("quick links follow the approved dock and rail layout across the mobile breakpoint", async ({ page }) => {
  await signIn(page);
  const menu = page.getByRole("button", { name: "Mở điều hướng", exact: true });
  const dock = page.getByRole("navigation", { name: "Điều hướng nhanh" });
  const rail = page.getByRole("navigation", { name: "Menu điều hướng" });
  for (const width of [320, 699, 700, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const mobile = width <= 699;
    const nav = mobile ? dock : rail;
    await expect(nav).toBeVisible();
    await expect(mobile ? rail : dock).not.toBeVisible();
    if (mobile) await expect(menu).toBeVisible();
    else await expect(menu).not.toBeVisible();
    const links = nav.getByRole("link");
    expect(await links.evaluateAll(items => items.map(item => item.getAttribute("href"))))
      .toEqual(mobile ? dockLinks : [...desktopLinks, "/me"]);
    const boxes = await Promise.all(["/search", "/notifications", "/chat"].map(async href => {
      const link = nav.locator(`a[href="${href}"]`);
      await expect(link).toBeInViewport({ ratio: 1 });
      return (await link.boundingBox())!;
    }));
    const axis = mobile ? "x" : "y";
    expect(boxes[0][axis]).toBeLessThan(boxes[1][axis]);
    expect(boxes[1][axis]).toBeLessThan(boxes[2][axis]);
  }
});
