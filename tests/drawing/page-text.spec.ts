// The flat page against drawPage at 1080 px, with each typeface: same line breaks,
// positions within 1 px (docs/ARCHITECTURE.md, Testing Strategy; PRD NFR-05).
import { expect, test, type Page } from "@playwright/test";
import { TYPEFACES } from "../../src/book/typefaces";

const WIDTH = 1080;
const HEIGHT = 1440;

test.use({ viewport: { width: WIDTH * 2, height: HEIGHT }, deviceScaleFactor: 1 });

/** Black text: darker than this is ink, and any pixel darker than the second may answer for it. */
const INK = 100;
const FAINT = 160;
/** Ink with nothing to answer for it this near is reported as this far off. */
const LOST = 12;

/**
 * NFR-05 is about the page as it rests and as it is exported, held to 1 px above everywhere.
 * The field a visitor types in is checked as well; where an engine sets a field another way
 * than a line of the page, what was measured stands here.
 */
const FIELD_APART: Partial<Record<string, number>> = {
  // Caveat picks some letters' form by what stands before them: the field shapes a paragraph
  // whole and the page one line at a time (Chromium and Firefox, after a soft wrap).
  caveat: 5,
  // WebKit sets a tilted field's letters a little off a tilted line: 2 pixels of ink in
  // Playfair Display and 1 in Special Elite have nothing within 1 px.
  "webkit playfair-display": 2,
  "webkit special-elite": 2,
};

type Apart = { px: number; over: number; at: [number, number]; ink: number };

/**
 * How far apart two renderings of the page are in one screenshot, the pages starting at `a` and
 * `b`: the furthest any pixel of ink in either one lies from ink in the other. No line or shape
 * is picked out, so letters that touch the next line's cannot be counted on the wrong side.
 */
async function apart(tool: Page, shot: Buffer, a: number, b: number): Promise<Apart> {
  return tool.evaluate(
    async ({ data, a, b, width, height, INK, FAINT, LOST }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      const light = (from: number) => {
        const { data } = context.getImageData(from, 0, width, height);
        const out = new Uint8Array(width * height);
        for (let i = 0; i < out.length; i++) {
          out[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
        }
        return out;
      };
      const [one, other] = [light(a), light(b)];
      const worst = { px: 0, over: 0, at: [0, 0] as [number, number], ink: 0 };
      for (const [from, against] of [[one, other], [other, one]]) {
        for (let j = 0; j < height; j++) {
          for (let i = 0; i < width; i++) {
            if (from[j * width + i] > INK) continue;
            worst.ink++;
            // The nearest answer, ring by ring outward.
            let ring = 0;
            search: for (; ring < LOST; ring++) {
              for (let y = Math.max(0, j - ring); y <= Math.min(height - 1, j + ring); y++) {
                for (let x = Math.max(0, i - ring); x <= Math.min(width - 1, i + ring); x++) {
                  if (against[y * width + x] <= FAINT) break search;
                }
              }
            }
            if (ring > 1) worst.over++;
            if (ring > worst.px) {
              worst.px = ring;
              worst.at = [i, j];
            }
          }
        }
      }
      return worst;
    },
    { data: shot.toString("base64"), a, b, width: WIDTH, height: HEIGHT, INK, FAINT, LOST },
  );
}

for (const { id, name } of TYPEFACES) {
  test(`${name}: the flat page and the drawn page agree`, async ({ page, context }, info) => {
    // By day: a page looks the same in either mode, and by night the dark plate, showing
    // through the window's own corner pixel in WebKit, is taken for ink on the page.
    await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
    await page.goto("/drawing-lab");
    await page.getByLabel("Typeface").selectOption(id);
    await expect(page.locator("[data-ready=true]")).toBeAttached({ timeout: 30_000 });
    // Nothing but the writing: no frame, no handles, no caret.
    await page.addStyleTag({
      content: ".item-frame{display:none} textarea{caret-color:transparent} section{outline:none!important}",
    });
    await expect(page.locator(`[data-item]`)).toHaveCount(4);
    const lines: string[][] = JSON.parse((await page.locator("[data-lines]").getAttribute("data-lines"))!);
    // The long ones have wrapped, and the typed breaks are kept, the empty line with them.
    expect(lines[1]).toEqual(["Sea air", "Gulls, all morning", "", "Lemon cake at four"]);
    expect(lines[2].length).toBeGreaterThan(1);

    const tool = await context.newPage();
    const resting = await apart(tool, await page.screenshot(), 0, WIDTH);
    expect(resting.ink, "there is writing to compare").toBeGreaterThan(2000);

    // The field the visitor types in, box by box, breaks and places its lines the same.
    let typed: Apart = { px: 0, over: 0, at: [0, 0], ink: 0 };
    for (const sample of ["left", "centre", "right", "tilted"]) {
      const item = page.locator(`[data-item="${sample}"]`);
      await item.click();
      await item.click();
      await expect(item.locator("textarea")).toBeFocused();
      const found = await apart(tool, await page.screenshot(), 0, WIDTH);
      if (found.px >= typed.px) typed = found;
      await page.keyboard.press("Escape");
      // Writing it did not change a single break.
      expect(JSON.parse((await page.locator("[data-lines]").getAttribute("data-lines"))!)).toEqual(lines);
    }

    // Printed so that each engine's own numbers can be read in the test run; where they differ,
    // also where, since an engine that is not on this machine can only be read from its log.
    console.log(`drawing ${info.project.name} ${id}: flat page ${resting.px} px, text field ${typed.px} px`);
    for (const [what, found] of [["flat page", resting], ["text field", typed]] as const) {
      if (found.px > 1) console.log(`  ${what}: ${found.over} pixels over 1 px, the furthest at ${found.at}`);
    }
    expect.soft(resting.px, "flat page against drawPage").toBeLessThanOrEqual(1);
    const field = FIELD_APART[id] ?? FIELD_APART[`${info.project.name} ${id}`] ?? 1;
    expect.soft(typed.px, "text field against drawPage").toBeLessThanOrEqual(field);

    // On lined and squared paper the writing stands on the lines (PRD FR-16), in the three
    // renderings alike. The printed lines are whitened: the letters alone are compared.
    await page.addStyleTag({ content: ":root{--color-paper-rule:white!important;--color-rubric:white!important}" });
    for (const kind of ["lined", "squared"]) {
      await page.getByRole("button", { name: `${kind} paper` }).click();
      // The button lies below the two pages: they are brought back to the top of the window.
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page.locator(`[data-paper=${kind}]`)).toBeAttached();

      // Every line of every upright box has its baseline 6 units above a line of the paper.
      const above = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-item]:not([data-item=tilted])")].flatMap((box) =>
          [...box.querySelectorAll("text")].map(
            // The first line of the paper is at 180 units and the next ones 55 apart.
            (line) => ((((180 - parseFloat(box.style.top) - line.y.baseVal.getItem(0).value) % 55) + 55) % 55),
          ),
        ),
      );
      expect(above.length).toBeGreaterThan(4);
      for (const gap of above) expect.soft(gap, `above a line of ${kind} paper`).toBeCloseTo(6, 1);

      const ruled = await apart(tool, await page.screenshot(), 0, WIDTH);
      expect(ruled.ink).toBeGreaterThan(2000);
      expect.soft(ruled.px, `flat page against drawPage, ${kind}`).toBeLessThanOrEqual(1);

      const item = page.locator('[data-item="left"]');
      await item.click();
      await item.click();
      await expect(item.locator("textarea")).toBeFocused();
      const writing = await apart(tool, await page.screenshot(), 0, WIDTH);
      expect.soft(writing.px, `text field against drawPage, ${kind}`).toBeLessThanOrEqual(field);
      await page.keyboard.press("Escape");
      console.log(`drawing ${info.project.name} ${id}: ${kind} ${ruled.px} px, field ${writing.px} px`);
    }
  });
}
