// The flat page against drawPage at 1080 px, with a photo in each mount, tilted: the same
// pictures, mounts, and places in every engine (docs/ARCHITECTURE.md, Testing Strategy; PRD
// NFR-05).
import { expect, test, type Page } from "@playwright/test";

const WIDTH = 1080;
const HEIGHT = 1440;

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

/** The share of pixels on either page with nothing like them within 1 px on the other, and the
 * share that is not paper, so that it is known there was something to compare. */
async function apart(tool: Page, shot: Buffer) {
  return tool.evaluate(
    async ({ data, width, height }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      const [one, other] = [0, width].map((from) => context.getImageData(from, 0, width, height).data);
      // Short of the edges, and of the side the gutter shades on the flat page alone.
      const [left, top, right, bottom] = [2, 2, width - 100, height - 2];
      let off = 0;
      let marked = 0;
      for (const [from, against] of [[one, other], [other, one]]) {
        for (let y = top; y < bottom; y++) {
          for (let x = left; x < right; x++) {
            const at = (y * width + x) * 4;
            if (Math.abs(from[at] - from[at + 2]) > 40 || from[at] < 180) marked++;
            let near = false;
            for (let j = -1; j <= 1 && !near; j++) {
              for (let i = -1; i <= 1 && !near; i++) {
                const to = at + (j * width + i) * 4;
                near = [0, 1, 2].every((channel) => Math.abs(from[at + channel] - against[to + channel]) <= 48);
              }
            }
            if (!near) off++;
          }
        }
      }
      const all = 2 * (right - left) * (bottom - top);
      return { off: off / all, marked: marked / all };
    },
    { data: shot.toString("base64"), width: WIDTH, height: HEIGHT },
  );
}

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
