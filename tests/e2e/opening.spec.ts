// The room and its Opening (PRD FR-02, FR-03, FR-29, NFR-09), at the three sizes.
import { expect, test, type Page } from "@playwright/test";
import { blankSpine, presented, scrollOpening, skipToShelf, titleField, unfoldTags, withoutGraphics } from "./helpers";

test.describe.configure({ timeout: 180_000 });

const opening = (page: Page) => page.locator(".opening");
const button = (page: Page, name: string) => page.getByRole("button", { name });
const take = blankSpine;
/** All of it in sight. A spine leans with its book, and a turned box measures a hair short of 1. */
const WHOLE = { ratio: 0.999 };
const skip = (page: Page) => button(page, "Skip to the shelf");

/** Waits until the room is ready, drawn or flat. */
const ready = (page: Page) =>
  expect(opening(page)).not.toHaveAttribute("data-graphics", "loading", { timeout: 120_000 });

test("the scroll unfolds the room to the shelf, and folds it back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await ready(page);
  await expect(opening(page)).toHaveAttribute("data-graphics", /webgl2|webgpu/);
  await expect(take(page)).toHaveCount(0);

  await scrollOpening(page, 0.5);
  await expect(page.locator(".opening-scene canvas")).toBeVisible();
  await expect(page.locator(".opening-paper")).toBeHidden();
  await expect(opening(page)).toHaveAttribute("data-view", "opening");
  // The controls of the first page stay where they are.
  await expect(page.getByRole("group", { name: "Theme mode" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Report a problem" })).toBeInViewport();

  await scrollOpening(page, 1);
  await expect(opening(page)).toHaveAttribute("data-view", "shelf", { timeout: 60_000 });
  await expect(take(page)).toBeInViewport(WHOLE);
  await expect(skip(page)).toHaveCount(0);

  await scrollOpening(page, 0);
  await expect(opening(page)).toHaveAttribute("data-view", "opening", { timeout: 60_000 });
  await expect(page.locator(".opening-paper")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Scroll to unfold.")).toBeVisible();
  await expect(take(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the sheet answers a visitor who scrolls before the room is ready", async ({ page, context }) => {
  // The room waits for the sheet's pictures, so held back they keep it from ever being ready.
  await context.route("**/room/*.webp", () => {});
  await page.goto("/");
  const drawn = (selector: string, property: "transform" | "opacity") =>
    page.locator(selector).evaluate((element, property) => getComputedStyle(element)[property], property);
  expect(await drawn(".folded-paper", "transform")).toBe("none");
  expect(await drawn(".opening-title", "opacity")).toBe("1");

  await presented(page);
  await scrollOpening(page, 0.05);
  await expect.poll(() => drawn(".folded-paper", "transform")).toMatch(/^matrix3d/);
  await expect.poll(async () => Number(await drawn(".opening-title", "opacity"))).toBeLessThan(1);
  await expect(opening(page)).toHaveAttribute("data-graphics", "loading");
});

test("the sheet answers a scroll before the page's code has run", async ({ page, context }) => {
  // On a slow line the first paint is all there is for a while: no script has arrived.
  await context.route("**/_next/static/**/*.js", () => {});
  await page.goto("/", { waitUntil: "commit" });
  const drawn = (selector: string, property: "transform" | "opacity") =>
    page.locator(selector).evaluate((element, property) => getComputedStyle(element)[property], property);
  await expect(page.getByText("Scroll to unfold.")).toBeVisible();
  // The track is as tall as it will be once the style has arrived.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(0);
  expect(await drawn(".folded-paper", "transform")).toBe("none");
  expect(await drawn(".opening-title", "opacity")).toBe("1");

  await presented(page);
  await scrollOpening(page, 0.05);
  await expect.poll(() => drawn(".folded-paper", "transform")).toMatch(/^matrix3d/);
  await expect.poll(async () => Number(await drawn(".opening-title", "opacity"))).toBeLessThan(1);
});

test("Skip arrives at the shelf at once, and the replay plays the Opening again", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await skipToShelf(page);
  await expect(take(page)).toBeFocused();

  await unfoldTags(page);
  await button(page, "Replay the opening").click();
  await expect(opening(page)).toHaveAttribute("data-view", "opening");
  // The tag that was pressed is gone: the focus waits on the way back, not on the page's body.
  await expect(skip(page)).toBeFocused();
  // Played through by itself, it ends at the shelf again.
  await expect(opening(page)).toHaveAttribute("data-view", "shelf", { timeout: 150_000 });
  await expect(take(page)).toBeFocused();
});

test("the shelf's tags are all there, hang inside the screen, and can be tapped", async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await ready(page);
  await skipToShelf(page);
  await unfoldTags(page);
  // Without graphics there is no opening to watch again.
  await expect(button(page, "Replay the opening")).toHaveCount(0);
  const controls = [
    take(page),
    page.getByRole("link", { name: "Report a problem" }),
    ...(await page.getByRole("group", { name: "Theme mode" }).locator("label").all()),
  ];
  for (const control of controls) {
    // The tags hang a little turned, which the browser measures a hair short of whole.
    await expect(control).toBeInViewport({ ratio: 0.99 });
    const box = (await control.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.5);
  }
});

test("theme mode changes at the shelf", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await skipToShelf(page);
  await unfoldTags(page);
  await page.getByRole("group", { name: "Theme mode" }).getByText("Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(opening(page)).toHaveAttribute("data-view", "shelf");
});

test("the whole way can be gone by keyboard", async ({ page }, info) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await ready(page);
  const tabTo = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement & { labels?: NodeListOf<HTMLLabelElement> };
        return (element.labels?.[0] ?? element).textContent?.trim() ?? "";
      });
      if (focused === name) return;
    }
    throw new Error(`Tab never reached "${name}"`);
  };
  await tabTo("Skip to the shelf");
  await page.keyboard.press("Enter");
  await expect(take(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(titleField(page)).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape");
  await expect(take(page)).toBeFocused({ timeout: 30_000 });
  // On a phone the tags are behind one.
  if (info.project.name === "phone") {
    await tabTo("More");
    await page.keyboard.press("Enter");
  }
  await tabTo("Light");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await tabTo("Report a problem");
});

test.describe("with reduced motion", () => {
  test("the finished room is there at once, with nothing to scroll or skip", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(opening(page)).toHaveAttribute("data-view", "shelf");
    await expect(skip(page)).toHaveCount(0);
    await expect(page.getByText("Scroll to unfold.")).toBeHidden();
    // The books' buttons arrive with the room's code, fetched once the page is idle. Beside
    // another test's drawing in software that takes longer than one assertion waits.
    await ready(page);
    await expect(take(page)).toBeInViewport(WHOLE);
    await expect(page.locator(".opening-scene canvas")).toBeVisible();
    await unfoldTags(page);
    await expect(button(page, "Replay the opening")).toHaveCount(0);
    const more = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(more).toBe(0);
  });
});

test.describe("without graphics", () => {
  test("a flat shelf stands where the room would, and everything is in reach", async ({ page }) => {
    await page.addInitScript(withoutGraphics);
    await page.goto("/");
    await ready(page);
    await expect(opening(page)).toHaveAttribute("data-graphics", "flat");
    await scrollOpening(page, 1);
    await expect(opening(page)).toHaveAttribute("data-view", "shelf", { timeout: 30_000 });
    await expect(page.locator(".flat-room > svg")).toBeVisible();
    await expect(page.locator(".flat-room path.flat-card").first()).toBeAttached();
    await expect(take(page)).toBeInViewport(WHOLE);
    await unfoldTags(page);
    await expect(page.getByRole("link", { name: "Report a problem" })).toBeInViewport();
    await expect(page.getByRole("group", { name: "Theme mode" })).toBeInViewport();
  });
});
