// The tools of the open book (PRD FR-16, FR-17, FR-20; DESIGN.md, Layout): what only a real
// browser can say of them, where things lie and what a drag does. What they change in the
// book is tried in src/app/book-tools.test.tsx.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { emptyPage, open, withoutGraphics, write } from "./helpers";

test.describe.configure({ timeout: 120_000 });

async function takeBook(page: Page) {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page);
}

/** A control of the open book: in the dock, or in the row above the page. */
const tool = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;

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
  for (const choice of await panel.getByRole("button", { name: /paper$|colour$/ }).all()) {
    const at = await box(choice);
    expect(Math.min(at.width, at.height)).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("pages are put in order by dragging, a removed one comes back, and undo takes back both", async ({ page }) => {
  await takeBook(page);
  await write(page, "The first of them");
  await page.keyboard.press("Escape");
  await tool(page, "Pages").click();
  const overview = page.getByRole("dialog", { name: "Pages" });
  const slot = (index: number) => overview.locator(`[data-slot="${index}"]`);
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
  const current = page.getByRole("dialog", { name: "Pages" }).getByRole("button", { name: "Go to page 1", exact: true });
  // Two rings: the gold one of where the book lies, which stays, and the focus's own round it.
  const rings = () =>
    current.evaluate((element) => ({
      lies: getComputedStyle(element).outlineColor,
      focus: getComputedStyle(element, "::after").borderImageSource,
    }));
  // The overview opens with the keyboard on the page the book lies open at.
  await expect(current).toBeFocused();
  const focused = await rings();
  expect(focused.focus).not.toBe("none");
  await page.keyboard.press("Tab");
  await expect(current).not.toBeFocused();
  expect(await rings()).toEqual({ lies: focused.lies, focus: "none" });
});
