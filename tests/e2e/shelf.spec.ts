// Taking a book (PRD FR-04, FR-05, FR-07, FR-08, FR-10, NFR-09), at the three sizes: off the
// shelf, named, opened, written in, put back, and taken again.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  backToShelf,
  blankSpine,
  emptyPage,
  hurry,
  openBook,
  openButton,
  skipToShelf,
  takeAndOpen,
  titleField,
  withoutGraphics,
  write,
} from "./helpers";

test.describe.configure({ timeout: 180_000 });

const opening = (page: Page) => page.locator(".opening");
const own = (page: Page, title: string) => page.getByRole("button", { name: `${title}, Linen` });
const empty = (page: Page) => page.getByText("Take one. They're blank.");
const counter = (page: Page) => page.getByRole("status");
const two = (info: TestInfo) => info.project.name === "laptop";

/** At the shelf, its books on it. */
async function arrive(page: Page, { graphics = false, reduced = false } = {}) {
  if (!graphics) await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await expect(opening(page)).not.toHaveAttribute("data-graphics", "loading", { timeout: 120_000 });
  if (graphics) await expect(opening(page)).toHaveAttribute("data-graphics", /webgl2|webgpu/);
  if (!reduced) await skipToShelf(page);
  await expect(blankSpine(page)).toBeVisible();
}

/** Back at the shelf, everything on it within reach. */
async function atShelf(page: Page) {
  await expect(opening(page)).toHaveAttribute("data-book", "shelf", { timeout: 120_000 });
  await expect(opening(page)).toHaveAttribute("data-view", "shelf");
  await expect(openBook(page)).toHaveCount(0);
  await expect(backToShelf(page)).toHaveCount(0);
}

async function turn(page: Page, way: "Next page" | "Previous page", info: TestInfo, to: number) {
  await page.getByRole("button", { name: way }).click();
  const range = two(info) ? `${2 * to + 1}–${2 * to + 2}` : `${to + 1}`;
  await expect(counter(page)).toHaveAttribute("aria-label", `Page ${range} of 12`, { timeout: 60_000 });
}

/** The whole way, there and back and there again. */
async function there(page: Page, info: TestInfo) {
  await expect(empty(page)).toBeVisible();
  await takeAndOpen(page, "Summer by the sea");
  await expect(openBook(page)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("heading", { name: "Summer by the sea" })).toBeAttached();
  await turn(page, "Next page", info, 1);
  const number = two(info) ? 3 : 2;
  await write(page, "A walk along the sea wall", number);
  await backToShelf(page).click();

  await atShelf(page);
  await expect(own(page, "Summer by the sea")).toBeFocused();
  await expect(empty(page)).toHaveCount(0);
  // The blank book's place stays filled.
  await expect(blankSpine(page)).toBeVisible();

  // Taken again: no name is asked for, and the one it has can be changed.
  await own(page, "Summer by the sea").click();
  await expect(titleField(page)).toHaveValue("Summer by the sea", { timeout: 120_000 });
  await titleField(page).fill("Autumn");
  await openButton(page).click();
  await expect(openBook(page)).toBeVisible({ timeout: 120_000 });
  // It opens where it was left, with what was written.
  await expect(page.getByRole("group", { name: "A walk along the sea wall" })).toBeVisible();
  await backToShelf(page).click();
  await atShelf(page);
  await expect(own(page, "Autumn")).toBeFocused();
  await expect(own(page, "Summer by the sea")).toHaveCount(0);
}

test("a book is taken, named, written in, put back, and found again", async ({ page }, info) => {
  await arrive(page);
  await there(page, info);
});

test("a second click on the book in hand opens it, and its name may stay empty", async ({ page }) => {
  await arrive(page);
  await blankSpine(page).click();
  await expect(openButton(page)).toBeVisible({ timeout: 30_000 });
  const size = page.viewportSize()!;
  // Where the book in hand stands: a little above the middle.
  await page.mouse.click(size.width / 2, size.height * 0.4);
  await expect(openBook(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Untitled" })).toBeAttached();
  await backToShelf(page).click();
  await atShelf(page);
  await expect(own(page, "Untitled")).toBeFocused();
});

test("on a touch screen the first tap shows which book, and the second takes it", async ({ page }, info) => {
  test.skip(two(info), "a finger's way");
  await arrive(page);
  await blankSpine(page).tap();
  await expect(page.locator(".book-tag")).toHaveText("Linen");
  await expect(opening(page)).toHaveAttribute("data-book", "shelf");
  // Once the book has leant out: a tap on one still moving is retried after a scroll of the
  // test's own, which leads back into the Opening.
  await blankSpine(page).evaluate((spine) => Promise.all(spine.getAnimations().map((leaning) => leaning.finished)));
  await blankSpine(page).tap();
  await expect(titleField(page)).toBeVisible({ timeout: 30_000 });
});

test("a blank book put back without being opened leaves nothing behind", async ({ page }) => {
  await arrive(page);
  await blankSpine(page).click();
  await titleField(page).fill("Never opened");
  await backToShelf(page).click();
  await atShelf(page);
  await expect(blankSpine(page)).toBeFocused();
  await expect(empty(page)).toBeVisible();
  await expect(own(page, "Never opened")).toHaveCount(0);
});

test("the browser's Back leads to the shelf from every step", async ({ page }) => {
  await arrive(page);
  // While it is being pulled out.
  await blankSpine(page).click();
  await expect(opening(page)).toHaveAttribute("data-book", "pulling");
  await page.goBack();
  await atShelf(page);
  await expect(blankSpine(page)).toBeFocused();

  // In the hand.
  await blankSpine(page).click();
  await expect(titleField(page)).toBeVisible({ timeout: 30_000 });
  await page.goBack();
  await atShelf(page);
  await expect(empty(page)).toBeVisible();

  // While the cover swings.
  await takeAndOpen(page, "Half open");
  await expect(opening(page)).toHaveAttribute("data-book", /opening|open/);
  await page.goBack();
  await atShelf(page);

  // Open.
  await takeAndOpen(page, "Wide open");
  await expect(openBook(page)).toBeVisible({ timeout: 30_000 });
  await page.goBack();
  await atShelf(page);
  await expect(own(page, "Wide open")).toBeFocused();
});

test("the whole way can be gone by keyboard", async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await expect(opening(page)).not.toHaveAttribute("data-graphics", "loading", { timeout: 120_000 });
  await page.getByRole("button", { name: "Skip to the shelf" }).focus();
  await page.keyboard.press("Enter");
  await expect(blankSpine(page)).toBeFocused();
  await page.keyboard.press("Enter");

  // With a keyboard at hand the field has the focus; on a touch screen the button does.
  await expect(openButton(page)).toBeVisible({ timeout: 30_000 });
  const fine = await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
  if (!fine) {
    await expect(openButton(page)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
  }
  await expect(titleField(page)).toBeFocused();
  await page.keyboard.type("By hand");
  await page.keyboard.press("Enter");
  await expect(openBook(page)).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press("Tab");
  await expect(backToShelf(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await atShelf(page);
  await expect(own(page, "By hand")).toBeFocused();

  // The list in reading order: the models above, in the order of their table (DESIGN.md, Book
  // Models), the visitor's books below.
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Blank Board book" })).toBeFocused();
  for (const model of ["Patchwork", "Ring", "Marbled", "Kraft", "Flannel", "Leather", "Linen"]) {
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: `Blank ${model} book` })).toBeFocused();
  }
  for (const model of ["Leather", "Flannel", "Kraft", "Marbled", "Ring", "Patchwork", "Board"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: `Blank ${model} book` })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(own(page, "By hand")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(titleField(page)).toHaveValue("By hand", { timeout: 30_000 });
  await page.keyboard.press("Escape");
  await atShelf(page);
  await expect(own(page, "By hand")).toBeFocused();
});

/** The short way, under reduced motion: taken, named, opened, and put back. */
async function quietly(page: Page) {
  await takeAndOpen(page, "Quietly");
  await expect(openBook(page)).toBeVisible({ timeout: 120_000 });
  await expect(emptyPage(page)).toBeVisible();
  await backToShelf(page).click();
  await atShelf(page);
  await expect(own(page, "Quietly")).toBeFocused();
}

test("in flat card nothing is drawn over the label on a book's spine", async ({ page }) => {
  await arrive(page);
  const spines = page.locator(".flat-spine");
  await expect(spines.first().locator("img").first()).toBeVisible();
  // The threads, wires, and bands each spine is made up of; a label hides what runs behind it.
  const made = ".flat-spine::before, .flat-spine::after";
  const crossed: (string | null)[] = [];
  for (const spine of await spines.all()) {
    const label = spine.locator("img").last();
    await label.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await label.boundingBox())!;
    // The middle of the label, inside whatever shape its card is cut to.
    const clip = { x: x + width * 0.25, y: y + height * 0.2, width: width * 0.5, height: height * 0.6 };
    const worn = await page.screenshot({ clip });
    const bare = await page.addStyleTag({ content: `${made} { visibility: hidden !important; }` });
    if (!worn.equals(await page.screenshot({ clip }))) crossed.push(await spine.getAttribute("data-model"));
    await bare.evaluate((sheet) => sheet.parentNode!.removeChild(sheet));
  }
  expect(crossed).toEqual([]);
});

test("under reduced motion each step is a cross-fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await arrive(page, { reduced: true });
  await quietly(page);
});

test.describe("the drawn room", () => {
  // Drawn in software here and in CI, a frame takes seconds: on the smallest screen only. The
  // open book's tests (book.spec.ts) take and open a drawn book at every size.
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "phone", "drawn in software, once is enough");
    test.slow();
  });

  test("gives its book into the hand, opens it, and takes it back", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await arrive(page, { graphics: true });
    await blankSpine(page).click();
    // The pull is left to run to its end by itself; the rest is clicked to theirs.
    await titleField(page).fill("Summer by the sea");
    // Behind the book, the room is a small soft picture of itself, not a filter on every frame.
    const veil = page.locator(".opening-veil");
    await expect(veil).toHaveCSS("opacity", "1", { timeout: 60_000 });
    expect(await veil.evaluate((sheet: HTMLCanvasElement) => sheet.width)).toBeLessThan(100);
    await openButton(page).click();
    await hurry(page, "open");
    await expect(openBook(page)).toHaveAttribute("data-graphics", /webgl2|webgpu/);
    await expect(emptyPage(page)).toBeVisible({ timeout: 120_000 });
    await backToShelf(page).click();
    await hurry(page, "shelf");
    await atShelf(page);
    await expect(own(page, "Summer by the sea")).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("lets each movement be a cross-fade under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await arrive(page, { graphics: true, reduced: true });
    await quietly(page);
  });
});
