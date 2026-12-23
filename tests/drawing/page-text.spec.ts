// The flat page against drawPage at 1080 px, with each typeface: same line breaks,
// positions within 1 px (docs/ARCHITECTURE.md, Testing Strategy; PRD NFR-05).
import { expect, test, type Page } from "@playwright/test";
import { TYPEFACES } from "../../src/book/typefaces";

const WIDTH = 1080;
const HEIGHT = 1440;

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

type Ink = { left: number; top: number; right: number; bottom: number; count: number } | null;

/**
 * Where the dark ink lies inside each region of a screenshot, the page at `from`. The paper
 * and its fibres are light; the text is black.
 */
async function inkOf(tool: Page, shot: Buffer, from: number, regions: { x: number; y: number; width: number; height: number }[]) {
  return tool.evaluate(
    async ({ data, from, regions }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      return regions.map((region) => {
        const x0 = Math.max(0, Math.floor(region.x));
        const y0 = Math.max(0, Math.floor(region.y));
        const width = Math.ceil(region.width);
        const height = Math.ceil(region.height);
        const { data } = context.getImageData(x0 + from, y0, width, height);
        let left = Infinity;
        let top = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        let count = 0;
        for (let j = 0; j < height; j++) {
          for (let i = 0; i < width; i++) {
            const at = (j * width + i) * 4;
            if (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2] > 100) continue;
            left = Math.min(left, x0 + i);
            right = Math.max(right, x0 + i);
            top = Math.min(top, y0 + j);
            bottom = Math.max(bottom, y0 + j);
            count++;
          }
        }
        return count ? { left, top, right, bottom, count } : null;
      });
    },
    { data: shot.toString("base64"), from, regions },
  );
}

const furthest = (a: Ink, b: Ink) =>
  Math.max(
    Math.abs(a!.left - b!.left),
    Math.abs(a!.top - b!.top),
    Math.abs(a!.right - b!.right),
    Math.abs(a!.bottom - b!.bottom),
  );

/** The bands of the page each box's lines lie in; the tilted box is taken whole. */
function regionsOf(lines: string[][]) {
  const line = 46 * 1.25;
  const tops = [150, 470, 790].map((y, box) => y - (lines[box].length * line) / 2);
  const bands = tops.flatMap((top, box) =>
    lines[box].map((text, index) => ({
      name: `box ${box + 1} line ${index + 1}`,
      empty: !text,
      x: 180,
      // Ascenders and descenders reach past their line, but not to the next one's middle.
      y: top + index * line,
      width: 720,
      height: line,
    })),
  );
  return [...bands, { name: "tilted box", empty: false, x: 150, y: 970, width: 780, height: 420 }];
}

for (const { id, name } of TYPEFACES) {
  test(`${name}: the flat page and the drawn page agree`, async ({ page, context }, info) => {
    await page.goto(`/drawing-lab?face=${id}`);
    await expect(page.locator("[data-ready=true]")).toBeAttached({ timeout: 30_000 });
    // Nothing but the writing: no frame, no handles, no caret.
    await page.addStyleTag({
      content: ".selection{display:none} textarea{caret-color:transparent} section{outline:none!important}",
    });
    await expect(page.locator(`[data-item]`)).toHaveCount(4);
    const lines: string[][] = JSON.parse((await page.locator("[data-lines]").getAttribute("data-lines"))!);
    // The long ones have wrapped, and the typed breaks are kept, the empty line with them.
    expect(lines[1]).toEqual(["Sea air", "Gulls, all morning", "", "Lemon cake at four"]);
    expect(lines[2].length).toBeGreaterThan(1);

    const tool = await context.newPage();
    const regions = regionsOf(lines).filter((region) => !region.empty);
    const resting = await page.screenshot();
    const drawn = await inkOf(tool, resting, WIDTH, regions);
    const flat = await inkOf(tool, resting, 0, regions);

    // The field the visitor types in, box by box, breaks and places its lines the same.
    const typed: Ink[] = [...flat];
    for (const [box, sample] of ["left", "centre", "right", "tilted"].entries()) {
      const item = page.locator(`[data-item="${sample}"]`);
      await item.click();
      await item.click();
      await expect(item.locator("textarea")).toBeFocused();
      const shot = await page.screenshot();
      const own = regions.map((region, index) => ({ region, index })).filter(({ region }) =>
        box === 3 ? region.name === "tilted box" : region.name.startsWith(`box ${box + 1} `),
      );
      const found = await inkOf(tool, shot, 0, own.map(({ region }) => region));
      own.forEach(({ index }, at) => (typed[index] = found[at]));
      await page.keyboard.press("Escape");
      // Writing it did not change a single break.
      expect(JSON.parse((await page.locator("[data-lines]").getAttribute("data-lines"))!)).toEqual(lines);
    }

    let resting_max = 0;
    let typed_max = 0;
    regions.forEach((region, index) => {
      expect(drawn[index], `${region.name} is drawn`).not.toBeNull();
      expect(flat[index], `${region.name} is on the flat page`).not.toBeNull();
      expect(typed[index], `${region.name} is in the field`).not.toBeNull();
      resting_max = Math.max(resting_max, furthest(drawn[index], flat[index]));
      typed_max = Math.max(typed_max, furthest(drawn[index], typed[index]));
    });
    // Printed so that each engine's own numbers can be read in the test run.
    console.log(`drawing ${info.project.name} ${id}: flat page ${resting_max} px, text field ${typed_max} px`);
    expect.soft(resting_max, "flat page against drawPage").toBeLessThanOrEqual(1);
    expect.soft(typed_max, "text field against drawPage").toBeLessThanOrEqual(1);
  });
}
