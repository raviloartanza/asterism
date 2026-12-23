// The way of a visitor through this part: take a blank book, write, arrange, turn, go back.
import { expect, test, type Page, type TestInfo } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

/** A device that can draw neither way (PRD NFR-09). */
function withoutGraphics() {
  Object.defineProperty(navigator, "gpu", { value: undefined, configurable: true });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    return /^webgl|^webgpu$/.test(type) ? null : (get as (...args: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof get;
}

async function takeBook(page: Page, { graphics = false } = {}) {
  if (!graphics) await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await page.getByRole("button", { name: "Take a blank book" }).click();
  const book = page.getByRole("region", { name: "Open book" });
  await expect(book).toHaveAttribute("data-graphics", graphics ? /webgl2|webgpu/ : "none", { timeout: 60_000 });
  // The flat frame goes once the 3D book is drawn.
  if (graphics) await expect(page.locator("[data-frame]")).toHaveCount(0, { timeout: 60_000 });
  return book;
}

/** Two pages lie open on the laptop, one on the tablet held upright and on the phone. */
const two = (info: TestInfo) => info.project.name === "laptop";
const view = (info: TestInfo, turn: number) =>
  two(info) ? `Page ${2 * turn + 1}–${2 * turn + 2} of 12` : `Page ${turn + 1} of 12`;
const counter = (page: Page) => page.getByRole("status");
const button = (page: Page, name: string) => page.getByRole("button", { name });
const sheet = (page: Page, number = 1) => page.getByRole("group", { name: `Page ${number}. Press Enter to write.` });

async function bounds(page: Page, number = 1) {
  return (await sheet(page, number).boundingBox())!;
}

/** Taps a little below a page's head, writes, and ends. */
async function write(page: Page, text: string, number = 1, down = 0.2) {
  const box = await bounds(page, number);
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * down);
  await expect(page.getByRole("textbox", { name: "Text" })).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  return page.getByRole("group", { name: text });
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

test("a blank book opens from the first page, and Back closes it", async ({ page }, info) => {
  await takeBook(page);
  await expect(counter(page)).toHaveAttribute("aria-label", view(info, 0));
  await expect(button(page, "Previous page")).toBeDisabled();
  await page.goBack();
  await expect(page.getByRole("region", { name: "Open book" })).toHaveCount(0);
  await expect(button(page, "Take a blank book")).toBeFocused();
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

  // Tapped once, it is selected and shows its two handles.
  await written.click();
  const size = (await button(page, "Resize the text box").boundingBox())!;
  await page.mouse.move(size.x + size.width / 2, size.y + size.height / 2);
  await page.mouse.down();
  // Narrower than its words, so that they take another line.
  await page.mouse.move(size.x + size.width / 2 - moved.width * 0.8, size.y + size.height / 2, { steps: 5 });
  await page.mouse.up();
  const narrow = (await written.boundingBox())!;
  expect(narrow.width).toBeLessThan(moved.width * 0.8);
  expect(narrow.height).toBeGreaterThan(moved.height);

  const tilt = (await button(page, "Tilt the text box").boundingBox())!;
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
    await expect(page.getByRole("textbox")).toHaveCount(0);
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
    await touch("touchStart", box.x + box.width * 0.8);
    for (let step = 1; step <= 5; step++) await touch("touchMove", box.x + box.width * (0.8 - step * 0.1));
    await touch("touchEnd");
    await expect(counter(page)).toHaveAttribute("aria-label", view(info, 1));
  });
});

test.describe("the 3D book", () => {
  // Drawn in software here and in CI, a frame takes seconds.
  test.beforeEach(() => test.slow());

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
