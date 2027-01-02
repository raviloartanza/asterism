// The main flow walked with a finger, start to end and back after a reload, in every engine
// (docs/ARCHITECTURE.md, Testing Strategy): here in Chromium, and in Firefox and WebKit by
// playwright.walk.config.ts, in CI. It tests where each movement ends, not how it runs, and
// fails on any error of the page's. Its small pictures say what each engine drew.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { closeButton, emptyPage, openBook, openButton, star } from "./helpers";

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
];
const WRITTEN = "Where the walk began";

const counter = (page: Page) => page.getByRole("status", { name: /^Page \d/ });
/** A piece of the dock. */
const button = (page: Page, name: string) => page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name, exact: true });

/**
 * A picture of what is on the screen, small enough to be kept with every run. It is written to a
 * file, so that it goes up with the run's results (checks.yml).
 */
async function picture(page: Page, info: TestInfo, name: string) {
  // What fades or slides has come to rest: for the picture only, nothing is tested by it.
  await page.waitForTimeout(1000);
  const path = info.outputPath(`${name}.jpg`);
  await page.screenshot({ type: "jpeg", quality: 60, scale: "css", path });
  await info.attach(name, { path, contentType: "image/jpeg" });
}

/** The book is the view: drawn in software, the first picture of it takes a while. */
async function open(page: Page) {
  await openButton(page).tap();
  await expect(openBook(page)).toHaveAttribute("data-live", "true", { timeout: 120_000 });
}

async function close(page: Page) {
  await closeButton(page).tap();
  await expect(openBook(page)).toHaveCount(0, { timeout: 120_000 });
  await expect(openButton(page)).toBeVisible();
}

for (const viewport of SIZES) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true });
    test.describe.configure({ timeout: 360_000 });
    // In Chromium once is enough: the sizes are set here.
    test.beforeEach(({ browserName }, info) => test.skip(browserName === "chromium" && info.project.name !== "laptop"));

    test("joins the stars, writes, turns, chooses a paper, and finds it all again", async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/");
      // Which of the two the engine walks, the 3D book or the drawn one (NFR-09): said in the log.
      const graphics = await page.evaluate(() => (document.createElement("canvas").getContext("webgl2") ? "WebGL 2" : "no graphics"));
      console.log(`walk ${info.project.name} ${viewport.width}x${viewport.height}: ${graphics}`);

      // The figure, by a finger: three stars, and the book may be opened.
      for (const number of [1, 5, 8]) await star(page, number).tap();
      await picture(page, info, "joined");
      await open(page);
      await picture(page, info, "open");

      // Writing, by a finger: the tool, then the place.
      await button(page, "Write").tap();
      const sheet = (await emptyPage(page).boundingBox())!;
      await page.touchscreen.tap(sheet.x + sheet.width * 0.3, sheet.y + sheet.height * 0.25);
      await expect(page.getByRole("textbox", { name: "Text" })).toBeFocused();
      await page.keyboard.type(WRITTEN);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("group", { name: WRITTEN })).toBeVisible();

      const first = await counter(page).getAttribute("aria-label");
      await button(page, "Next page").tap();
      await expect(counter(page)).not.toHaveAttribute("aria-label", first!, { timeout: 60_000 });
      await expect(openBook(page)).toHaveAttribute("data-turning", "false", { timeout: 60_000 });
      const second = (await counter(page).getAttribute("aria-label"))!;

      // In the rail, and on a phone in the bar.
      const paper = page.getByRole("button", { name: "Paper", exact: true });
      await paper.tap();
      const panel = page.getByRole("complementary", { name: "Paper" });
      await panel.getByRole("button", { name: "Lined paper" }).tap();
      await expect(panel.getByRole("button", { name: "Lined paper" })).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await picture(page, info, "lined");
      // As the panel folds, the sign moves from its head to the rail: both are there a moment.
      await expect(page.locator(".save-status").last()).toHaveText("Saved");

      await close(page);
      await picture(page, info, "closed-again");

      await page.reload();
      await open(page);
      // It lies open where it was left, with its paper, and what was written is a turn back.
      await expect(counter(page)).toHaveAttribute("aria-label", second);
      await paper.tap();
      // The panel is fetched on this first asking, while the book just opened is still being drawn.
      await expect(panel.getByRole("button", { name: "Lined paper" })).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
      // It takes the focus a moment after it comes; Escape is its own only from then.
      await expect(panel.locator(":focus")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await button(page, "Previous page").tap();
      await expect(counter(page)).toHaveAttribute("aria-label", first!, { timeout: 60_000 });
      await expect(page.getByRole("group", { name: WRITTEN })).toBeVisible();
      await picture(page, info, "found");
      expect(errors).toEqual([]);
    });
  });
}
