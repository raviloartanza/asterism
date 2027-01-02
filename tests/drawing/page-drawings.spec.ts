// The flat page against drawPage at 1080 px, with drawings of every tool: the marker over
// writing and over itself, the pen, both foils, and an erased place, on all four papers
// (docs/ARCHITECTURE.md, Testing Strategy; PRD FR-15, NFR-05).
import { expect, test } from "@playwright/test";
import { apart, HEIGHT, WIDTH } from "../apart";

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

test("drawings on all four papers: the flat page and the drawn page agree", async ({ page, context }, info) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
  await page.goto("/drawing-lab");
  await page.getByLabel("Typeface").selectOption("drawings");
  await expect(page.locator("[data-ready=true]")).toBeAttached({ timeout: 30_000 });
  // WebKit draws a scroll bar into its screenshot.
  await page.addStyleTag({ content: ".item-frame{display:none} section{outline:none!important} ::-webkit-scrollbar{display:none}" });
  await expect(page.locator("section[data-page] canvas[data-sheet]")).toHaveCount(4);

  const tool = await context.newPage();
  for (const tone of ["white", "cream", "grey", "black"]) {
    // The buttons lie below what is compared and out of view.
    await page.getByRole("button", { name: `${tone} tone` }).dispatchEvent("click");
    await expect(page.locator(`canvas[data-drawn][data-tone=${tone}]`)).toBeAttached();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const { off, marked } = await apart(tool, await page.screenshot());
    console.log(`drawing ${info.project.name} drawings ${tone}: ${(off * 100).toFixed(3)}% apart, ${(marked * 100).toFixed(1)}% marked`);
    expect(off, `flat page against drawPage on ${tone}`).toBeLessThanOrEqual(0.003);
  }
});
