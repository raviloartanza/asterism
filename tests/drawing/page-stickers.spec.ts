// The flat page against drawPage at 1080 px, with cut-outs: notched, cornered, tilted, large and
// small. Their paper, its edge, and its shadow are painted by one piece of code for both
// (docs/ARCHITECTURE.md, Testing Strategy; PRD NFR-05).
import { expect, test } from "@playwright/test";
import { apart, HEIGHT, WIDTH } from "../apart";

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

test("cut-out stickers: the flat page and the drawn page agree", async ({ page, context }, info) => {
  await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
  await page.goto("/drawing-lab");
  await page.getByLabel("Typeface").selectOption("stickers");
  await expect(page.locator("[data-ready=true]")).toBeAttached({ timeout: 30_000 });
  // WebKit draws a scroll bar into its screenshot.
  await page.addStyleTag({ content: ".item-frame{display:none} section{outline:none!important} ::-webkit-scrollbar{display:none}" });
  await expect(page.locator(".page-print[data-drawn]")).toHaveCount(4, { timeout: 30_000 });

  const tool = await context.newPage();
  const { off, marked } = await apart(tool, await page.screenshot());
  console.log(`drawing ${info.project.name} stickers: ${(off * 100).toFixed(3)}% apart, ${(marked * 100).toFixed(0)}% marked`);
  expect(marked, "there are pictures to compare").toBeGreaterThan(0.15);
  expect(off, "flat page against drawPage").toBeLessThanOrEqual(0.003);
});
