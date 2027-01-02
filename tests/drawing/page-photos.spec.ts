// The flat page against drawPage at 1080 px, with a photo in each mount, tilted: the same
// pictures, mounts, and places in every engine (docs/ARCHITECTURE.md, Testing Strategy; PRD
// NFR-05).
import { expect, test } from "@playwright/test";
import { apart, HEIGHT, WIDTH } from "../apart";

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

test("photos in their mounts: the flat page and the drawn page agree", async ({ page, context }, info) => {
  await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
  await page.goto("/drawing-lab");
  await page.getByLabel("Typeface").selectOption("photos");
  await expect(page.locator("[data-ready=true]")).toBeAttached({ timeout: 30_000 });
  // WebKit draws a scroll bar into its screenshot.
  await page.addStyleTag({ content: ".item-frame{display:none} section{outline:none!important} ::-webkit-scrollbar{display:none}" });
  await expect(page.locator(".page-print[data-drawn]")).toHaveCount(5, { timeout: 30_000 });

  const tool = await context.newPage();
  const { off, marked } = await apart(tool, await page.screenshot());
  console.log(`drawing ${info.project.name} photos: ${(off * 100).toFixed(3)}% apart, ${(marked * 100).toFixed(0)}% marked`);
  expect(marked, "there are pictures to compare").toBeGreaterThan(0.3);
  expect(off, "flat page against drawPage").toBeLessThanOrEqual(0.003);
});
