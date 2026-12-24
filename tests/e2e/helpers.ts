import { expect, type Page } from "@playwright/test";

/** A device that can draw neither way (PRD NFR-09). */
export function withoutGraphics() {
  Object.defineProperty(navigator, "gpu", { value: undefined, configurable: true });
  // A worker would have graphics of its own: with no canvas to hand it, the room stays here.
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", { value: undefined });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    return /^webgl|^webgpu$/.test(type) ? null : (get as (...args: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof get;
}

/**
 * Waits until the browser has drawn the page. In a browser that has just drawn the room in
 * software, a new page can go seconds without a frame, and a page that draws none is told of
 * no scroll. A visitor scrolls what they see.
 */
export const presented = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/**
 * Scrolls to a place in the Opening's track, 0 to 1, as a wheel would: in steps under half a
 * screen, a moment apart (workspace TOOLKIT.md, GSAP).
 */
export async function scrollOpening(page: Page, place: number) {
  const { from, to, step } = await page.evaluate((place) => {
    const track = document.querySelector<HTMLElement>(".opening")!;
    return { from: window.scrollY, to: (track.offsetHeight - innerHeight) * place, step: innerHeight * 0.4 };
  }, place);
  const steps = Math.ceil(Math.abs(to - from) / step);
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), from + ((to - from) * i) / steps);
    await page.waitForTimeout(50);
  }
}

/** Arrives at the shelf by the control that skips the Opening. */
export async function skipToShelf(page: Page) {
  await page.getByRole("button", { name: "Skip to the shelf" }).click();
  await page.locator('.opening[data-view="shelf"]').waitFor();
}

/** On a phone the shelf's tags are behind one that unfolds. */
export async function unfoldTags(page: Page) {
  const more = page.getByRole("button", { name: "More" });
  if (!(await more.count()) || (await more.getAttribute("aria-expanded")) !== "false") return;
  await more.click();
  // A tag clicked while the leaflet is still opening makes Playwright scroll to find it,
  // and a scroll at the shelf folds the room back.
  await page
    .locator(".shelf-panel")
    .evaluate((panel) => Promise.all(panel.getAnimations({ subtree: true }).map((each) => each.finished)));
}

/** The blank book's spine on the shelf. */
export const blankSpine = (page: Page) => page.getByRole("button", { name: "Blank Linen book" });
export const titleField = (page: Page) => page.getByRole("textbox", { name: "Title" });
export const openButton = (page: Page) => page.getByRole("button", { name: "Open", exact: true });
export const backToShelf = (page: Page) => page.getByRole("button", { name: "Back to the shelf" });
export const openBook = (page: Page) => page.getByRole("region", { name: "Open book" });

/** A sheet of the open book that nothing is written on yet. */
export const emptyPage = (page: Page, number = 1) => page.getByRole("group", { name: `Page ${number}. Press Enter to write.` });

/**
 * Brings the movements of a book to their end, as a click during one does (DESIGN.md, Motion),
 * until the path stands at `at`. Drawn in software, as here and in CI, the movements themselves
 * take minutes on a large screen.
 */
export async function hurry(page: Page, at: "held" | "open" | "shelf") {
  await expect(async () => {
    // The layer that takes a click while a book moves, clicked only while it is there: a
    // click on the shelf itself would take the focus from the book just put down.
    await page.evaluate(() => document.querySelector<HTMLElement>(".in-hand-touch")?.click());
    await expect(page.locator(".opening")).toHaveAttribute("data-book", at, { timeout: 1000 });
  }).toPass({ timeout: 150_000 });
}

/** Takes the blank book off the shelf, names it, and opens it; `drawn` where graphics are on. */
export async function takeAndOpen(page: Page, title = "", { drawn = false } = {}) {
  await blankSpine(page).click();
  if (drawn) await hurry(page, "held");
  await titleField(page).fill(title);
  await openButton(page).click();
  if (drawn) await hurry(page, "open");
}

/** Taps a little below a page's head, writes, and ends. */
export async function write(page: Page, text: string, number = 1, down = 0.2) {
  const box = (await emptyPage(page, number).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * down);
  await expect(page.getByRole("textbox", { name: "Text" })).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  return page.getByRole("group", { name: text });
}
