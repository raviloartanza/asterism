import { expect, test } from "@playwright/test";
import { cover, dockAtRest, open, railPiece, showThemes, star, withoutGraphics } from "./helpers";

test.use({ colorScheme: "light" });
// The theme mode is the same with or without the 3D book, which would only slow this down.
test.beforeEach(({ page }) => page.addInitScript(withoutGraphics));

test("is dark at a first visit, even on a device that prefers light (FR-29)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await showThemes(page);
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
});

test("makes theme a state of the dock, which a press elsewhere only brings back", async ({ page }) => {
  await page.goto("/");
  const dock = page.getByRole("toolbar", { name: "Tools" });
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  // With no graphics the sky's piece leaves the dock: waited for, before the dock is measured.
  await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
  await dockAtRest(page);
  const width = async () => (await dock.boundingBox())!.width;
  const whole = await width();
  await showThemes(page);
  await dockAtRest(page);
  // Three pieces of their own: wider than the unopened book's few, narrower than a fuller dock.
  expect(await width()).not.toBe(whole);
  await expect(page.locator(".dock-body .piece:visible")).toHaveText(["Light", "Dark", "System"]);
  await expect(page.getByRole("radio", { name: "Dark" })).toBeFocused();

  // A press on a star brings the dock back, and joins nothing.
  const at = (await star(page, 1).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(page.getByRole("group", { name: "Theme mode" })).toHaveCount(0);
  await expect(theme).toBeFocused();
  await expect(page.locator(".joining [role=status]")).toHaveText("");

  await showThemes(page);
  await page.keyboard.press("Escape");
  await expect(theme).toBeFocused();

  // A choice: the dock stays on it for a moment, then is as it was.
  await showThemes(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.001 });
  await page.getByRole("group", { name: "Theme mode" }).getByText("Light").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(theme).toBeVisible();
  // What fades where the three stood still shows in gold which was taken.
  const fading = page.locator(".dock-ghosts .piece:has(input:checked)");
  await expect(fading).toHaveText("Light");
  // Gold is a filled surface, not a cut plate (DESIGN.md, Colours).
  expect(await fading.evaluate((piece) => getComputedStyle(piece).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await page.evaluate(() => document.querySelector(".dock")!.getAnimations({ subtree: true }).forEach((each) => each.finish()));
  await dockAtRest(page);
  expect(await width()).toBe(whole);
});

test("keeps what stands on gold black under the pointer (DESIGN.md, Colours)", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "no pointer hovers");
  await page.goto("/");
  await open(page);
  const onGold = [
    railPiece(page, "Stickers"),
    page.getByRole("button", { name: "Select", exact: true }),
    page.getByRole("button", { name: "Choose a photo" }),
  ];
  for (const piece of onGold) {
    await piece.hover();
    // Its icon in the colour of its word: on gold, the black one.
    const ink = await piece.evaluate((element) => getComputedStyle(element).color);
    await expect(piece.locator("svg.icon")).toHaveCSS("color", ink);
  }
});

test("remembers light and sets it before the application's scripts run", async ({ page }) => {
  await page.goto("/");
  await showThemes(page);
  await page.getByRole("group", { name: "Theme mode" }).getByText("Light").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  // Without the built scripts only the inline one in <head> can have set the theme.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(cover(page)).toBeVisible();
});

test("follows the device in system mode", async ({ page }) => {
  await page.goto("/");
  await showThemes(page);
  await page.getByRole("group", { name: "Theme mode" }).getByText("System").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("can be changed with the keyboard", async ({ page }) => {
  await page.goto("/");
  await showThemes(page);
  await page.getByRole("radio", { name: "Dark" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("still shows which mode is chosen when the device forces its colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await showThemes(page);
  const fill = (name: string) =>
    page
      .locator("label", { hasText: name })
      .evaluate((label) => getComputedStyle(label).backgroundColor);

  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect(await fill("Dark")).not.toBe(await fill("Light"));
});
