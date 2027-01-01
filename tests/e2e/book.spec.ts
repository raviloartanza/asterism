// The open book: write, arrange, turn. How it is opened and closed is path.spec.ts.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { emptyPage as sheet, open, openBook, withoutGraphics, write } from "./helpers";

test.describe.configure({ timeout: 120_000 });

/**
 * The 3D book's first opening in software: some 40 s alone on four threads (26 programs to
 * build), and CI's runners are up to twice as slow as the fastest of them.
 */
const SOFTWARE_OPENING = 240_000;

async function takeBook(page: Page, { graphics = false } = {}) {
  if (!graphics) await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page, graphics ? SOFTWARE_OPENING : undefined);
  const book = openBook(page);
  await expect(book).toHaveAttribute("data-graphics", graphics ? /webgl2|webgpu/ : "none");
  // The flat frame goes once the 3D book is drawn.
  if (graphics) await expect(page.locator("[data-frame]")).toHaveCount(0, { timeout: 60_000 });
  return book;
}

/** Two pages lie open on the laptop, one on the tablet held upright and on the phone. */
const two = (info: TestInfo) => info.project.name === "laptop";
const view = (info: TestInfo, turn: number) =>
  two(info) ? `Page ${2 * turn + 1}–${2 * turn + 2} of 12` : `Page ${turn + 1} of 12`;
const counter = (page: Page) => page.getByRole("status", { name: /^Page \d/ });
const button = (page: Page, name: string) => page.getByRole("button", { name });

async function bounds(page: Page, number = 1) {
  return (await sheet(page, number).boundingBox())!;
}

/** A mouse held down on the outer corner of the right-hand page and taken across. */
async function dragCorner(page: Page, info: TestInfo, share: number, steps = 6) {
  const box = await bounds(page, two(info) ? 2 : 1);
  const from = { x: box.x + box.width - 8, y: box.y + box.height - 8 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(from.x - (box.width * share * step) / steps, from.y - 10);
    await page.waitForTimeout(30);
  }
  // At rest before letting go, so that it is where the corner is that counts.
  await page.waitForTimeout(150);
  await page.mouse.up();
}

/**
 * Notes on the body that a sheet was in the air, and whether the flat pages were out of sight
 * then: a quick turn is over before a poll can see it.
 */
const watchTurns = (page: Page) =>
  page.evaluate(() => {
    const book = document.querySelector("[data-turning]")!;
    new MutationObserver(() => {
      if (book.getAttribute("data-turning") !== "true") return;
      const flat = book.querySelector("section[data-page]")!;
      document.body.dataset.turned = `flat pages ${getComputedStyle(flat).visibility}`;
    }).observe(book, { attributeFilter: ["data-turning"] });
  });

test("a blank book opens at its first page", async ({ page }, info) => {
  await takeBook(page);
  await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0));
  await expect(button(page, "Previous page")).toBeDisabled();
});

test("text is written where the page is tapped, then moved, resized, and tilted", async ({ page }) => {
  await takeBook(page);
  const written = await write(page, "A walk along the sea wall");
  await expect(written).toBeVisible();

  const start = (await written.boundingBox())!;
  // Leftward: a new box reaches nearly to the page's right edge, and stops there.
  await page.mouse.move(start.x + 80, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + 40, start.y + start.height / 2 + 120, { steps: 5 });
  await page.mouse.up();
  const moved = (await written.boundingBox())!;
  expect(moved.y - start.y).toBeGreaterThan(100);
  expect(start.x - moved.x).toBeGreaterThan(25);

  // Tapped once, it is selected, its handles on its own edge.
  await written.click();
  const size = (await page.locator('[data-grip="east"]').boundingBox())!;
  await page.mouse.move(size.x + size.width / 2, size.y + size.height / 2);
  await page.mouse.down();
  // Narrower than its words, so that they take another line.
  await page.mouse.move(size.x + size.width / 2 - moved.width * 0.8, size.y + size.height / 2, { steps: 5 });
  await page.mouse.up();
  const narrow = (await written.boundingBox())!;
  expect(narrow.width).toBeLessThan(moved.width * 0.8);
  expect(narrow.height).toBeGreaterThan(moved.height);

  const tilt = (await page.locator('[data-grip="tilt"]').boundingBox())!;
  await page.mouse.move(tilt.x + tilt.width / 2, tilt.y + tilt.height / 2);
  await page.mouse.down();
  await page.mouse.move(tilt.x + 70, tilt.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(written).toHaveAttribute("style", /rotate\([1-9]/);
});

test("only the typeface in use is fetched", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (request) => request.resourceType() === "font" && fonts.push(request.url()));
  await takeBook(page);
  await page.waitForLoadState("networkidle");
  const before = fonts.length;
  await write(page, "Sea air");
  await page.waitForLoadState("networkidle");
  expect(fonts.length - before).toBeLessThanOrEqual(1);
});

test.describe("turning without graphics", () => {
  test("by the buttons and by the arrow keys", async ({ page }, info) => {
    await takeBook(page);
    await button(page, "Next page").click();
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1));
    await page.keyboard.press("ArrowRight");
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 2));
    await page.keyboard.press("ArrowLeft");
    await button(page, "Previous page").click();
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0));
  });

  test("by dragging a corner, and a half-done drag falls back", async ({ page }, info) => {
    await takeBook(page);
    await dragCorner(page, info, 0.3);
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0));
    await dragCorner(page, info, two(info) ? 1.4 : 0.75);
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1));
    // A drag is not a tap: nothing was started on the page.
    await expect(page.getByRole("textbox", { name: "Text" })).toHaveCount(0);
  });

  test("by a swipe", async ({ page, context }, info) => {
    test.skip(two(info), "a finger's way");
    await takeBook(page);
    const box = await bounds(page);
    const finger = await context.newCDPSession(page);
    const touch = (type: string, x?: number) =>
      finger.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: x === undefined ? [] : [{ x, y: box.y + box.height / 2 }],
      });
    // Far enough to turn the page by its distance too: on a slow machine the finger seems to
    // have rested before it lifts, and a flick is then no flick.
    await touch("touchStart", box.x + box.width * 0.9);
    for (let step = 1; step <= 5; step++) await touch("touchMove", box.x + box.width * (0.9 - step * 0.14));
    await touch("touchEnd");
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1));
  });
});

test.describe("the 3D book", () => {
  // One after another: drawn in software, each uses every thread there is, and two at once
  // each take twice as long.
  test.describe.configure({ mode: "default" });
  // Drawn in software here and in CI, a frame takes seconds.
  test.beforeEach(() => test.setTimeout(480_000));

  test("turns a sheet, shows the flat pages again, and keeps what was written", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const book = await takeBook(page, { graphics: true });
    await expect(book.locator("canvas").first()).toBeAttached();
    const written = await write(page, "Before the turn");
    // Let go of the box: while it is selected, its own buttons stand where the page buttons do.
    await page.keyboard.press("Escape");

    await watchTurns(page);
    await button(page, "Next page").click();
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1), { timeout: 60_000 });
    await expect(book).toHaveAttribute("data-turning", "false");
    await expect(page.locator("body")).toHaveAttribute("data-turned", "flat pages hidden");
    await expect(sheet(page, two(info) ? 3 : 2)).toBeVisible();

    await button(page, "Previous page").click();
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0), { timeout: 60_000 });
    await expect(written).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("lets a half-dragged sheet fall back", async ({ page }, info) => {
    const book = await takeBook(page, { graphics: true });
    // Few steps: in software each one costs several slow frames.
    await dragCorner(page, info, 0.3, 2);
    await expect(book).toHaveAttribute("data-turning", "false", { timeout: 120_000 });
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0));
  });

  test("under reduced motion no sheet moves: the pages cross-fade", async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const book = await takeBook(page, { graphics: true });
    await watchTurns(page);
    await button(page, "Next page").click();
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1));
    await expect(book).toHaveAttribute("data-turning", "false");
    await expect(page.locator("body")).not.toHaveAttribute("data-turned");
  });
});
