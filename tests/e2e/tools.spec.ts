// The tools of the open book (PRD FR-10, FR-16, FR-17, FR-20; DESIGN.md, Layout): what only a real
// browser can say of them, where things lie and what a drag does. What they change in the
// book is tried in src/app/book-tools.test.tsx.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { emptyPage, open, openBook, withoutGraphics, write } from "./helpers";

test.describe.configure({ timeout: 120_000 });

async function takeBook(page: Page) {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page);
}

/** A control of the open book: in the dock, or in the row above the page. */
const tool = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** A plate slides to its place: measured or pressed once it stands. */
const standing = (plate: Locator) => expect.poll(() => plate.evaluate((element) => element.getAnimations().length)).toBe(0);

/** How many pixels two boxes share, in each direction at least nought. */
const shared = (a: Awaited<ReturnType<typeof box>>, b: Awaited<ReturnType<typeof box>>) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

test("a panel moves the book and takes none of it away, and the foot stays clear of the page", async ({ page }) => {
  await takeBook(page);
  const window = page.viewportSize()!;
  const sheet = emptyPage(page);
  const strip = page.getByRole("toolbar", { name: "Tools" });
  expect(shared(await box(sheet), await box(strip))).toBe(0);

  await tool(page, "Paper").click();
  const panel = page.getByRole("complementary", { name: "Paper" });
  await panel.getByRole("button", { name: "Lined paper" }).click();
  // Once the book has come to rest beside the panel, the whole page is in the window.
  await expect
    .poll(async () => {
      const at = await box(sheet);
      return (
        shared(at, await box(panel)) === 0 &&
        at.x >= 0 &&
        at.y >= 0 &&
        at.x + at.width <= window.width &&
        at.y + at.height <= window.height
      );
    })
    .toBe(true);
  // Every paper and colour is a target a finger can hit (DESIGN.md, Interface Components).
  // The two rows of choices; the panel's own close button is as large as a pointer asks.
  for (const choice of await panel.getByRole("group", { name: /^(Paper|Colour)$/ }).getByRole("button").all()) {
    const at = await box(choice);
    expect(Math.min(at.width, at.height)).toBeGreaterThanOrEqual(44);
  }
  // Off the choices, whose names would take Escape first.
  await page.mouse.move(1, 1);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("the Paper panel's two rows share their two edges, and its pieces of a row wear no plate", async ({ page }) => {
  await takeBook(page);
  await tool(page, "Paper").click();
  const panel = page.getByRole("complementary", { name: "Paper" });
  // Both rows as they lie once the panel has come in: their outer edges, and the colours' lines.
  const rows = () =>
    panel.evaluate((plate) => {
      const [papers, colours] = [...plate.querySelectorAll(".paper-choices")].map((row) =>
        [...row.children].map((piece) => piece.getBoundingClientRect()),
      );
      const edges = (row: DOMRect[]) => [Math.min(...row.map((at) => at.left)), Math.max(...row.map((at) => at.right))];
      const [papersFrom, papersTo] = edges(papers);
      const [coloursFrom, coloursTo] = edges(colours);
      return {
        lines: new Set(colours.map((at) => Math.round(at.top))).size,
        // In one row with the papers (a wide, low window) the two stand side by side.
        beside: Math.abs(papers[0].top - colours[0].top) < 2,
        apart: Math.max(Math.abs(papersFrom - coloursFrom), Math.abs(papersTo - coloursTo)),
      };
    });
  await expect.poll(async () => (await rows()).lines).toBe(1);
  await expect.poll(async () => { const { beside, apart } = await rows(); return beside || apart < 1; }).toBe(true);
  // "One of a row on a plate" (material.css): at rest it has no surface of its own.
  const quiet = page.locator(".key[data-variant=quiet]").first();
  await expect(quiet).toBeAttached();
  expect(await quiet.evaluate((key) => getComputedStyle(key).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
});

test("the pages stand in a catalogue beside the book, which turns to the one pressed", async ({ page, hasTouch }) => {
  await takeBook(page);
  const sheet = emptyPage(page);
  await tool(page, "Pages").click();
  const overview = page.getByRole("complementary", { name: "Pages" });
  await standing(overview);
  // The book has made way for it: nothing of the page is under the plate, and the dock is not either.
  await expect.poll(async () => shared(await box(sheet), await box(overview))).toBe(0);
  expect(shared(await box(overview), await box(page.getByRole("toolbar", { name: "Tools" })))).toBe(0);
  // Every thumbnail and every button of the panel: 44 px for a finger, 32 under a pointer
  // (DESIGN.md, Layout and Spacing: sizes).
  for (const control of await overview.getByRole("button").all()) {
    const at = await box(control);
    expect(Math.min(at.width, at.height)).toBeGreaterThanOrEqual(hasTouch ? 44 : 32);
  }
  // Drawn when they come into sight: those at the top of the list are there.
  await expect(overview.locator("li").first().locator("canvas")).toHaveAttribute("data-drawn", "");

  await overview.getByRole("button", { name: "Go to page 5", exact: true }).click();
  await expect(page.getByRole("status", { name: /^Page 5/ })).toBeAttached();
  await expect(overview).toBeVisible();
  await expect(overview.getByRole("group", { name: "Page 5 of 12" })).toBeVisible();
});

test("pages are put in order by dragging, a removed one comes back, and undo takes back both", async ({ page }) => {
  await takeBook(page);
  await write(page, "The first of them");
  await page.keyboard.press("Escape");
  await tool(page, "Pages").click();
  const overview = page.getByRole("complementary", { name: "Pages" });
  const slot = (index: number) => overview.locator(`[data-slot="${index}"]`);
  await standing(overview);
  const written = await slot(0).getAttribute("data-page-id");

  const from = await box(overview.getByRole("button", { name: "Go to page 1", exact: true }));
  const to = await box(overview.getByRole("button", { name: "Go to page 2", exact: true }));
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(slot(1)).toHaveAttribute("data-page-id", written!);

  await overview.getByRole("button", { name: "Remove page 2" }).click();
  await expect(overview.locator("li")).toHaveCount(11);
  await overview.getByRole("button", { name: "Undo removing the page" }).click();
  await expect(slot(1)).toHaveAttribute("data-page-id", written!);
  await overview.getByRole("button", { name: "Close pages" }).click();

  // The move, the removal, and its return, taken back from the keyboard.
  for (let step = 0; step < 3; step++) await page.keyboard.press("Control+z");
  await tool(page, "Pages").click();
  await expect(slot(0)).toHaveAttribute("data-page-id", written!);
});

test("the page the book lies open at still shows when the keyboard is on it", async ({ page }) => {
  await takeBook(page);
  await tool(page, "Pages").focus();
  await page.keyboard.press("Enter");
  const current = page.getByRole("complementary", { name: "Pages" }).getByRole("button", { name: "Go to page 1", exact: true });
  // Two rings: the gold one of where the book lies, which stays, and the focus's own round it.
  const rings = () =>
    current.evaluate((element) => ({
      lies: getComputedStyle(element).boxShadow,
      focus: getComputedStyle(element).outlineStyle,
    }));
  // The overview opens with the keyboard on the page the book lies open at.
  await expect(current).toBeFocused();
  const focused = await rings();
  expect(focused.focus).not.toBe("none");
  await page.keyboard.press("Tab");
  await expect(current).not.toBeFocused();
  expect(await rings()).toEqual({ lies: focused.lies, focus: "none" });
  expect(focused.lies).not.toBe("none");
});

const field = (page: Page) => page.getByRole("textbox", { name: "Text" });
const WAITS = /where you want to write\.|Press Enter to write on this page\./;

test("Write is taken from the dock, waits for the page, and lets go after one box", async ({ page, hasTouch }) => {
  await takeBook(page);
  const at = await box(emptyPage(page));
  const press = (x: number, y: number) => (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await (hasTouch ? tool(page, "Write").tap() : tool(page, "Write").click());
  await expect(tool(page, "Write")).toHaveAttribute("aria-pressed", "true");
  const line = page.getByText(WAITS);
  await expect(line).toHaveText(`${hasTouch ? "Tap" : "Click"} where you want to write.`);
  // The line stands above the dock and over no part of it.
  expect(shared(await box(line), await box(page.getByRole("toolbar", { name: "Tools" })))).toBe(0);

  await press(at.x + at.width * 0.2, at.y + at.height * 0.2);
  await expect(field(page)).toBeFocused();
  await expect(tool(page, "Write")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.type("Sea air");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Sea air" })).toBeVisible();
  // Once used, the line never comes again, after a reload too.
  await page.reload();
  await open(page);
  await tool(page, "Write").click();
  await expect(tool(page, "Write")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(WAITS)).toHaveCount(0);
});

test("Write is taken and used by the keyboard alone", async ({ page }) => {
  await takeBook(page);
  await tool(page, "Write").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(WAITS)).toHaveText("Press Enter to write on this page.");
  await expect(emptyPage(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused();
  await page.keyboard.type("Low water");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Low water" })).toBeVisible();
});

test("an empty hand lets go by a click, and writes by a double one", async ({ page, hasTouch }) => {
  await takeBook(page);
  const at = await box(emptyPage(page));
  const [x, y] = [at.x + at.width * 0.25, at.y + at.height * 0.6];
  const press = () => (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await press();
  await page.waitForTimeout(600);
  await press();
  await expect(field(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await press();
  await press();
  await expect(field(page)).toBeFocused();
});

test("a box is chosen, set by its bar and by Place, and the panel is closed again", async ({ page, hasTouch }) => {
  await takeBook(page);
  await write(page, "Sea air");
  await page.keyboard.press("Escape");
  const item = page.getByRole("group", { name: "Sea air" });
  await item.click();
  const bar = page.getByRole("toolbar", { name: "Writing: Sea air" });
  await expect(bar).toBeVisible();
  const window = page.viewportSize()!;
  const inWindow = async (locator: Locator) => {
    const at = await box(locator);
    return at.x >= 0 && at.y >= 0 && at.x + at.width <= window.width + 0.5 && at.y + at.height <= window.height + 0.5;
  };
  expect(await inWindow(bar)).toBe(true);
  // The bar is over neither the writing nor a handle's mark.
  for (const part of [item, ...(await page.locator("[data-grip] svg").all())])
    expect(shared(await box(bar), await box(part))).toBe(0);
  await bar.getByRole("button", { name: "Larger" }).click();
  await expect(bar.getByRole("status", { name: "Size 52" })).toBeVisible();

  await bar.getByRole("button", { name: "Details" }).click();
  const panel = page.getByRole("complementary", { name: "Writing" });
  const size = panel.getByRole("textbox", { name: "Size" });
  await expect(size).toHaveValue("52");
  // The book has come to rest: what was chosen is in view, and not under the panel.
  await expect.poll(async () => (await inWindow(item)) && shared(await box(item), await box(panel)) === 0).toBe(true);
  await size.fill("40");
  await size.press("Enter");
  await expect(size).toHaveValue("40");
  // Where the box stands on its own sheet: the book may still be on its way, this is not.
  const across = () =>
    item.evaluate((element) => {
      const sheet = element.closest(".flat-page")!.getBoundingClientRect();
      return (element.getBoundingClientRect().x - sheet.x) / sheet.width;
    });
  const was = await across();
  await panel.getByRole("button", { name: "Move right" }).click();
  await expect.poll(across).toBeGreaterThan(was + 0.001);
  for (const control of await panel.getByRole("button").all()) {
    const at = await box(control);
    expect(Math.min(at.width, at.height)).toBeGreaterThanOrEqual(hasTouch ? 44 : 32);
  }
  // Off the buttons, whose names would take Escape first.
  await page.mouse.move(1, 1);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(item).toBeVisible();
});

test("both panels stand from 1280 px, and one at a time below", async ({ page }) => {
  await takeBook(page);
  const window = page.viewportSize()!;
  const left = (name: string) => page.getByRole("complementary", { name, exact: true });
  // At the first opening the left panel stands open at Stickers from 1280 px on, else none.
  await expect(left("Stickers")).toHaveCount(window.width >= 1280 ? 1 : 0);
  await tool(page, "Paper").click();
  await expect(left("Paper")).toBeVisible();
  await expect(left("Stickers")).toHaveCount(0);
  // Once it has come in, it stands beside the rail, and on a phone above the bar.
  await standing(left("Paper"));
  expect(shared(await box(left("Paper")), await box(tool(page, "Pages")))).toBe(0);
  await tool(page, "Pages").click();
  await expect(left("Pages")).toBeVisible();
  await expect(left("Paper")).toHaveCount(0);
  // A phone has no properties button: its panel comes by "Details".
  const opener = page.getByRole("button", { name: "Open properties" });
  if (await opener.isVisible()) {
    await opener.click();
    await expect(left("Properties")).toBeVisible();
    await expect(left("Pages")).toHaveCount(window.width >= 1280 ? 1 : 0);
  }
});

test("a step held down is taken back at once", async ({ page }) => {
  await takeBook(page);
  await write(page, "Sea air");
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Sea air" }).click();
  const bar = page.getByRole("toolbar", { name: "Writing: Sea air" });
  const larger = await box(bar.getByRole("button", { name: "Larger" }));
  await page.mouse.move(larger.x + larger.width / 2, larger.y + larger.height / 2);
  await page.mouse.down();
  await expect.poll(async () => Number(await bar.locator("output").textContent())).toBeGreaterThan(60);
  await page.mouse.up();
  await tool(page, "Undo").click();
  await expect(bar.locator("output")).toHaveText("44");
});

test("a dragged box leans onto the middle of the page, and its corner sizes it", async ({ page, hasTouch }) => {
  await takeBook(page);
  await write(page, "Sea air");
  await page.keyboard.press("Escape");
  const item = page.getByRole("group", { name: "Sea air" });
  await item.click();
  const sheet = await box(openBook(page).locator(".flat-page").filter({ has: item }));
  const was = await box(item);
  const from = { x: was.x + was.width / 2, y: was.y + was.height / 2 };
  // To within a hair of the middle of the page.
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(sheet.x + sheet.width / 2 + 2, from.y + 40, { steps: 8 });
  await expect(page.locator('[data-guide="x"][data-on]')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator("[data-guide][data-on]")).toHaveCount(0);
  await expect
    .poll(async () => {
      const at = await box(item);
      return Math.abs(at.x + at.width / 2 - (sheet.x + sheet.width / 2));
    })
    .toBeLessThan(1);

  const size = page.getByRole("status", { name: /^Size/ });
  const before = hasTouch ? "" : await size.textContent();
  const corner = await box(page.locator('[data-grip="se"]'));
  const [x, y] = [corner.x + corner.width / 2, corner.y + corner.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 30, { steps: 6 });
  await page.mouse.up();
  if (!hasTouch) await expect(size).not.toHaveText(before!);
});

test("on a phone the page moves up for the panel, and what is chosen stays in view", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the phone's own layout");
  await takeBook(page);
  await write(page, "Low water", 1, 0.85);
  await page.keyboard.press("Escape");
  const item = page.getByRole("group", { name: "Low water" });
  await item.click();
  const sheet = openBook(page).locator(".flat-page").filter({ has: item });
  const was = await box(sheet);
  await page.getByRole("button", { name: "Details" }).click();
  const panel = page.getByRole("complementary", { name: "Writing" });
  await expect(panel).toBeVisible();
  await expect.poll(async () => shared(await box(item), await box(panel)) === 0 && (await box(sheet)).y < was.y).toBe(true);
  // The page keeps its size.
  expect((await box(sheet)).width).toBeCloseTo(was.width, 0);
});

test("on a phone lying down the bar stays off the handles beside the panel", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone, turned");
  await page.setViewportSize({ width: 844, height: 390 });
  await takeBook(page);
  await write(page, "Sea air", 1, 0.42);
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Sea air" }).click();
  const bar = page.getByRole("toolbar", { name: "Writing: Sea air" });
  await bar.getByRole("button", { name: "Details" }).click();
  const tilt = page.getByRole("complementary", { name: "Writing" }).getByRole("textbox", { name: "Tilt" });
  await tilt.fill("-12");
  await tilt.press("Enter");
  // Once the book is at rest beside the panel.
  await expect
    .poll(async () => {
      const at = await box(bar);
      let over = 0;
      for (const mark of await page.locator("[data-grip] svg").all()) over += shared(at, await box(mark));
      return over;
    })
    .toBe(0);
});

test("on a phone lying down the title at the head of a full panel stays as high as a finger needs", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone, turned");
  await page.setViewportSize({ width: 844, height: 390 });
  await takeBook(page);
  // A section that holds more than the window shows.
  await tool(page, "Paper").click();
  const panel = page.getByRole("complementary", { name: "Paper" });
  await expect(panel).toBeVisible();
  await expect.poll(async () => (await box(panel.getByRole("textbox", { name: "Title" }))).height).toBeGreaterThanOrEqual(44);
});

test("on a small phone lying down the rail, the panel, the page, and the upright dock stand apart", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a phone, turned");
  await page.setViewportSize({ width: 667, height: 375 });
  await takeBook(page);
  await tool(page, "Paper").click();
  const panel = page.getByRole("complementary", { name: "Paper" });
  await expect(panel).toBeVisible();
  const dock = page.getByRole("toolbar", { name: "Tools" });
  const rail = page.getByRole("toolbar", { name: "Sections" });
  await expect.poll(async () => shared(await box(panel), await box(dock))).toBe(0);
  await expect.poll(async () => shared(await box(panel), await box(rail))).toBe(0);
  await expect.poll(async () => shared(await box(panel), await box(emptyPage(page)))).toBe(0);
  await expect.poll(async () => shared(await box(emptyPage(page)), await box(dock))).toBe(0);
  // The dock stands upright.
  const at = await box(dock);
  expect(at.height).toBeGreaterThan(at.width);
});

test("a box begun with a click is as wide as its words, and wraps at the margin of the page", async ({ page }) => {
  await takeBook(page);
  const sheet = await box(emptyPage(page));
  // Page units to CSS pixels.
  const unit = sheet.width / 1080;
  await page.mouse.dblclick(sheet.x + 200 * unit, sheet.y + 300 * unit);
  const field = page.getByRole("textbox", { name: "Text" });
  await expect(field).toBeFocused();
  await page.keyboard.type("Sea air");
  const item = page.locator("[data-item]");
  const short = await box(item);
  // Where it was clicked, to the pixel a pointer says.
  expect(Math.abs(short.x - sheet.x - 200 * unit)).toBeLessThan(1.5);
  // Two short words at 44 units are far from half the page.
  expect(short.width).toBeLessThan(220 * unit);
  await page.keyboard.type(", and the tide went out past the last of the boats and left them lying on the sand");
  const long = await box(item);
  expect(long.x).toBeCloseTo(short.x, 1);
  expect(long.x + long.width).toBeLessThanOrEqual(sheet.x + 1008 * unit + 1);
  expect(long.height).toBeGreaterThan(short.height * 1.5);
  await page.keyboard.press("Escape");
  // Close round them: no line as it is drawn is wider than the box, and one all but fills it.
  const widths = await item.locator("text").evaluateAll((lines) => lines.map((line) => (line as SVGTextElement).getComputedTextLength()));
  const wide = await item.evaluate((element) => parseFloat((element as HTMLElement).style.width));
  expect(widths.length).toBeGreaterThan(1);
  expect(Math.max(...widths)).toBeLessThanOrEqual(wide + 0.5);
  expect(Math.max(...widths)).toBeGreaterThan(wide - 30);
});

test("while a line is written it is broken only where the page breaks it", async ({ page }) => {
  await takeBook(page);
  const sheet = await box(emptyPage(page));
  await page.mouse.dblclick(sheet.x + (200 * sheet.width) / 1080, sheet.y + (300 * sheet.width) / 1080);
  const field = page.getByRole("textbox", { name: "Text" });
  await expect(field).toBeFocused();
  /** How many lines the field holds its words on. */
  const lines = () =>
    field.evaluate((element: HTMLTextAreaElement) => {
      const { height } = element.style;
      element.style.height = "0px";
      const style = getComputedStyle(element);
      const held = (element.scrollHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight);
      element.style.height = height;
      return Math.round(held);
    });
  // Short of half the page at 44 units: one line, whatever was typed last.
  const words = "A walk along the sea wall".split(" ");
  for (const [at, word] of words.entries()) {
    // With no space after it, which would give the box room to spare.
    await page.keyboard.type(at ? ` ${word}` : word);
    await expect.poll(lines, word).toBe(1);
  }
});

test("the gold tile is seen under what is pressed, also while the pointer rests on it", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "A finger does not rest over what it pressed.");
  await takeBook(page);
  await write(page, "Sea air");
  await page.getByRole("toolbar", { name: "Writing: Sea air" }).getByRole("button", { name: "Details" }).click();
  const alignment = page.getByRole("group", { name: "Alignment" });
  const right = alignment.getByRole("button").last();
  await right.click();
  await expect(right).toHaveAttribute("aria-pressed", "true");
  await expect(right).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect
    .poll(async () => {
      const piece = await box(right);
      return shared(piece, await box(alignment.locator(".gold-tile"))) / (piece.width * piece.height);
    })
    .toBeGreaterThan(0.95);
});

test("bold by its keys, and a new box begins in the typeface last used, after a reload too", async ({ page }) => {
  await takeBook(page);
  await write(page, "Sea air");
  const first = page.getByRole("group", { name: "Sea air" });
  /** The face a box's words are set in. */
  const face = (item: Locator) =>
    item.locator("text").first().evaluate((line) => `${getComputedStyle(line).fontFamily} ${getComputedStyle(line).fontWeight}`);
  // Written and let go of, the box is selected and has the keyboard.
  await expect(first).toBeFocused();
  await page.keyboard.press("Control+b");
  await expect.poll(() => face(first)).toContain("700");
  await page.getByRole("toolbar", { name: "Writing: Sea air" }).getByRole("button", { name: "Typeface: Caveat" }).click();
  await page.getByRole("dialog", { name: "Typeface" }).getByRole("button", { name: "Lora", exact: true }).click();
  await expect.poll(() => face(first)).toContain("Lora");
  await expect(page.locator(".save-status")).toHaveText("Saved");
  await page.reload();
  await open(page);
  const next = await write(page, "Tide out", 1, 0.6);
  await expect.poll(() => face(next)).toContain("Lora");
});

test("the plates at the item bar stay in the window and clear of the dock", async ({ page }) => {
  await takeBook(page);
  await write(page, "Sea air");
  const bar = page.getByRole("toolbar", { name: "Writing: Sea air" });
  const window = page.viewportSize()!;
  const strip = await box(page.getByRole("toolbar", { name: "Tools" }));
  for (const [piece, name] of [["Typeface: Caveat", "Typeface"], ["Colour: The paper’s own ink", "Colour"]]) {
    await bar.getByRole("button", { name: piece }).click();
    const plate = page.getByRole("dialog", { name });
    await expect(plate.getByRole("button").first()).toBeVisible();
    const at = await box(plate);
    expect(shared(at, strip), `${name} plate on the dock`).toBe(0);
    expect(at.x >= 0 && at.y >= 0 && at.x + at.width <= window.width + 0.5 && at.y + at.height <= window.height + 0.5).toBe(true);
    await bar.getByRole("button", { name: piece }).click();
    await expect(plate).toHaveCount(0);
  }
});

test("at 320 px what is done with the chosen page stands in sight under the pages", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the narrowest phone");
  await page.setViewportSize({ width: 320, height: 568 });
  await takeBook(page);
  await tool(page, "Pages").click();
  const overview = page.getByRole("complementary", { name: "Pages" });
  await standing(overview);
  // Without a scroll of the panel: the pages scroll, and these stay under them.
  for (const name of ["Move page 1 later", "Remove page 1"])
    await expect(overview.getByRole("button", { name }), name).toBeInViewport({ ratio: 1 });
});

test("at 320 px the head of a panel from the bottom keeps name and close in one row", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the narrowest phone");
  await page.setViewportSize({ width: 320, height: 568 });
  await takeBook(page);
  /** The head of the panel that stands, and how far its pieces lie off one line. */
  const head = (name: string) =>
    page.getByRole("complementary", { name, exact: true }).locator(".side-panel-head").evaluate((row) => {
      const middles = [...row.querySelectorAll("h2, button[data-close]")].map((piece) => {
        const at = piece.getBoundingClientRect();
        return at.top + at.height / 2;
      });
      const pieces = [...row.querySelectorAll("button")].map((piece) => piece.getBoundingClientRect());
      return {
        off: Math.max(...middles) - Math.min(...middles),
        // To a hundredth: a box laid at a fraction of a pixel measures 43.99998.
        least: Math.round(Math.min(...pieces.flatMap((at) => [at.width, at.height])) * 100) / 100,
        past: Math.max(...pieces.map((at) => at.right)) - row.getBoundingClientRect().right,
      };
    });
  // "Stickers" is the longest of the names; the others stand in the same row.
  for (const [piece, name] of [["Paper", "Paper"], ["Pages", "Pages"], ["Photos", "Photos"], ["Stickers", "Stickers"]]) {
    await tool(page, piece).click();
    await expect.poll(async () => (await head(name)).off, { message: name }).toBeLessThan(2);
    expect(await head(name)).toMatchObject({ least: 44, past: expect.any(Number) });
    expect((await head(name)).past, name).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: `Close ${name.toLowerCase()}` }).click();
    await expect(page.getByRole("complementary", { name, exact: true })).toHaveCount(0);
  }
  // A selected item's panel has its item's name there.
  await write(page, "Low water");
  await page.getByRole("group", { name: "Low water" }).click();
  await page.getByRole("button", { name: "Details" }).click();
  await expect.poll(async () => (await head("Writing")).off).toBeLessThan(2);
});

// The eight ready styles (PRD FR-44): a section of the left panel, and on a phone a row.
test("a ready style puts a box on the page by a click, a drag, or Enter, written at once", async ({ page, hasTouch }, info) => {
  test.skip(info.project.name === "phone", "A phone has the row above its bar.");
  await takeBook(page);
  await tool(page, "Styles").click();
  const styles = page.getByRole("complementary", { name: "Styles" });
  const piece = (name: string) => styles.getByRole("button", { name, exact: true });
  const field = page.getByRole("textbox", { name: "Text" });
  await expect(styles.getByRole("group", { name: "Ready styles" }).getByRole("button")).toHaveCount(8);

  await (hasTouch ? piece("Gold title").tap() : piece("Gold title").click());
  await expect(field).toBeFocused();
  await page.keyboard.type("Summer");
  await page.keyboard.press("Escape");
  const title = page.getByRole("group", { name: "Summer" });
  await expect(title).toBeVisible();

  // Off the panel's pieces, whose names would take Escape first.
  await page.keyboard.press("Escape");
  await piece("Marker").focus();
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  // Typed at once, the words stand in one line though the typeface may be on its way.
  await page.keyboard.type("Up here");
  await page.keyboard.press("Escape");
  const loud = page.getByRole("group", { name: "Up here" });
  await expect.poll(async () => (await box(loud)).y).toBeGreaterThan((await box(title)).y);

  if (hasTouch) return;
  const from = await box(piece("Typed"));
  const sheet = await box(page.locator(".flat-page").first());
  const at = { x: sheet.x + sheet.width * 0.5, y: sheet.y + sheet.height * 0.2 };
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y, { steps: 8 });
  await page.mouse.up();
  await expect(field).toBeFocused();
  await page.keyboard.type("Let go");
  await page.keyboard.press("Escape");
  const dropped = await box(page.getByRole("group", { name: "Let go" }));
  expect(Math.abs(dropped.x + dropped.width / 2 - at.x)).toBeLessThan(4);
  expect(Math.abs(dropped.y + dropped.height / 2 - at.y)).toBeLessThan(4);
});

test("on a phone the ready styles stand above the bar while Write is in use", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Elsewhere they are a section of the left panel.");
  await takeBook(page);
  await expect(tool(page, "Styles")).toHaveCount(0);
  await tool(page, "Write").tap();
  const row = page.getByRole("group", { name: "Ready styles" });
  await expect(row.getByRole("button")).toHaveCount(8);
  await expect(row.getByRole("button", { name: "Handwriting" })).toHaveAttribute("aria-pressed", "true");
  const bar = page.getByRole("toolbar", { name: "Tools" });
  await expect.poll(async () => shared(await box(row), await box(bar))).toBe(0);
  for (const piece of await row.getByRole("button").all()) expect((await box(piece)).height).toBeGreaterThanOrEqual(44);

  await row.getByRole("button", { name: "Letter" }).tap();
  await expect(row.getByRole("button", { name: "Letter" })).toHaveAttribute("aria-pressed", "true");
  const sheet = await box(emptyPage(page));
  await page.touchscreen.tap(sheet.x + sheet.width * 0.4, sheet.y + sheet.height * 0.3);
  const field = page.getByRole("textbox", { name: "Text" });
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS("font-family", /Homemade Apple/);
  await expect(row).toHaveCount(0);
});

test("on the narrowest phone the marked style is seen whole, clear of the row's faded ends", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Elsewhere they are a section of the left panel.");
  await page.setViewportSize({ width: 320, height: 568 });
  await takeBook(page);
  await tool(page, "Write").tap();
  const row = page.getByRole("group", { name: "Ready styles" });
  const clear = async (name: string) => {
    const at = await box(row.getByRole("button", { name }));
    return at.x >= 40 && at.x + at.width <= 280;
  };
  await expect.poll(() => clear("Handwriting")).toBe(true);
  await row.getByRole("button", { name: "Letter" }).tap();
  await expect.poll(() => clear("Letter")).toBe(true);
});
