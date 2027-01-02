import { expect, type Page } from "@playwright/test";

/** A device that can draw neither way (PRD NFR-09). */
export function withoutGraphics() {
  Object.defineProperty(navigator, "gpu", { value: undefined, configurable: true });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    return /^webgl|^webgpu$/.test(type) ? null : (get as (...args: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof get;
}

/** What opens the book: the cover once it has gold, else the dock's "Open". */
export const openButton = (page: Page) => page.getByRole("button", { name: "Open the book" }).first();
/** The dock's "Open". */
export const openPiece = (page: Page) => page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Open the book" });
export const closeButton = (page: Page) => page.getByRole("button", { name: "Close the book" });
export const titleField = (page: Page) => page.getByRole("textbox", { name: "Title" });
/** A piece of the rail, on a laptop and a tablet: a section of the left panel. */
export const railPiece = (page: Page, name: string) => page.getByRole("toolbar", { name: "Sections" }).getByRole("button", { name, exact: true });

/**
 * Brings the title into view above the open book: on a laptop and a tablet it is at the head of
 * the left panel, which is folded at first below 1280 px (DESIGN.md, Layout and Spacing). Says
 * whether it opened the panel for it.
 */
export async function showTitle(page: Page) {
  if (await titleField(page).isVisible()) return false;
  await railPiece(page, "Stickers").click();
  await expect(titleField(page)).toBeVisible();
  return true;
}
export const openBook = (page: Page) => page.getByRole("region", { name: "Open book" });

/** A sheet of the open book that nothing is written on yet. */
export const emptyPage = (page: Page, number = 1) => page.getByRole("group", { name: `Page ${number}. Press Enter to write.` });

/** Waits out the dock's change from one set of pieces to the next, so that each is where it stays. */
export async function dockAtRest(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.querySelector(".dock")!.getAnimations({ subtree: true }).length))
    .toBe(0);
}

/** The three theme modes are behind the dock's "Theme". */
export async function showThemes(page: Page) {
  if (!(await page.getByRole("group", { name: "Theme mode" }).isVisible())) {
    await page.getByRole("button", { name: "Theme", exact: true }).click();
  }
}

/** The closed book's title as its cover shows it. */
export const coverTitle = (page: Page) => page.locator(".closed-book-title").first();

/** The closed book as it is drawn, unopened or in gold. */
export const cover = (page: Page) => page.locator(".closed-book");
export const star = (page: Page, number: number) => page.getByRole("button", { name: new RegExp(`^Star ${number},`) });

/**
 * Gives an unopened cover its figure, three stars pressed; a cover that has its gold is left
 * as it is.
 */
export async function joinStars(page: Page) {
  await expect(async () => {
    // Pressed again where the application was not yet there to hear it.
    if (!(await openButton(page).isVisible())) for (const number of [1, 5, 8]) await star(page, number).click();
    await expect(openButton(page)).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/**
 * Opens the closed book, its figure joined first where it has none, and waits until the open one
 * is the view. Drawn in software, as here and in CI, the first picture of the 3D book can take a
 * while: `wait` is how long, in milliseconds.
 */
export async function open(page: Page, wait = 120_000) {
  await joinStars(page);
  await openButton(page).click();
  await expect(openBook(page)).toHaveAttribute("data-live", "true", { timeout: wait });
}

/** Closes the open book, and waits until it is gone: the movement is drawn in software too. */
export async function close(page: Page) {
  await closeButton(page).click();
  await expect(openBook(page)).toHaveCount(0, { timeout: 60_000 });
}

/**
 * Writes the book's title, which is typed above the open book alone: opens it, writes, and
 * closes it again. The panels are left as they were.
 */
export async function writeTitle(page: Page, title: string) {
  await open(page);
  const shown = await showTitle(page);
  await titleField(page).fill(title);
  await titleField(page).press("Enter");
  if (shown) await railPiece(page, "Stickers").click();
  await close(page);
}

/** Clicks twice a little below a page's head, writes, and ends. */
export async function write(page: Page, text: string, number = 1, down = 0.2) {
  const box = (await emptyPage(page, number).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width * 0.2, box.y + box.height * down);
  await expect(page.getByRole("textbox", { name: "Text" })).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  return page.getByRole("group", { name: text });
}
