import { expect, type Page } from "@playwright/test";

/** A device that can draw neither way (PRD NFR-09). */
export function withoutGraphics() {
  Object.defineProperty(navigator, "gpu", { value: undefined, configurable: true });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    return /^webgl|^webgpu$/.test(type) ? null : (get as (...args: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof get;
}

export const openButton = (page: Page) => page.getByRole("button", { name: "Open the book" });
export const closeButton = (page: Page) => page.getByRole("button", { name: "Close the book" });
export const titleField = (page: Page) => page.getByRole("textbox", { name: "Title" });
export const openBook = (page: Page) => page.getByRole("region", { name: "Open book" });

/** A sheet of the open book that nothing is written on yet. */
export const emptyPage = (page: Page, number = 1) => page.getByRole("group", { name: `Page ${number}. Press Enter to write.` });

/** On a phone the theme mode and the link to us are behind one button. */
export async function showControls(page: Page) {
  const more = page.getByRole("button", { name: "More" });
  if (await more.isVisible()) await more.click();
}

/**
 * Opens the closed book, and waits until the open one is the view. Drawn in software, as here
 * and in CI, the first picture of the 3D book can take a while.
 */
export async function open(page: Page) {
  await openButton(page).click();
  await expect(openBook(page)).toHaveAttribute("data-live", "true", { timeout: 120_000 });
}

/** Closes the open book, and waits until it is gone. */
export async function close(page: Page) {
  await closeButton(page).click();
  await expect(openBook(page)).toHaveCount(0);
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
