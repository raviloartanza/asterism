/**
 * The only code that draws a page on a canvas (docs/ARCHITECTURE.md, Components). The sheet
 * in the air and every export call it, which is what makes them equal to the page.
 */
import { inkOn, PAGE_HEIGHT, PAGE_WIDTH, type Page, type Paper, type TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { layoutLines } from "./geometry";
import { paintPaper } from "./paper";
import { shownOn } from "./shown";
import { fontMetrics, underlineOf } from "./text-metrics";
import { fontOf, loadTypeface } from "./typefaces";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const ALIGN = { start: "left", middle: "center", end: "right" } as const;

function paintText(context: Context, item: TextBox, paper: Paper) {
  const box = shownOn(item, paper);
  const font = fontOf(box);
  context.save();
  context.translate(box.x, box.y);
  context.rotate((box.tilt * Math.PI) / 180);
  context.translate(-box.width / 2, -box.height / 2);
  context.font = font;
  context.fillStyle = pageColour(inkOn(box.colour, paper.tone));
  context.textBaseline = "alphabetic";
  // Advances as the font gives them, not fitted to this size's pixels: as the page does.
  Object.assign(context, { textRendering: "geometricPrecision", fontKerning: "normal" });
  for (const line of layoutLines(box, fontMetrics(font, box.size))) {
    context.textAlign = ALIGN[line.anchor];
    context.fillText(line.text, line.x, line.baseline);
    if (box.underline && line.text) {
      const under = underlineOf(line, box, font);
      context.fillRect(under.x, under.y, under.width, under.height);
    }
  }
  context.restore();
}

/** Everything a page needs before it can be drawn: its typefaces. */
export async function loadPage(page: Page) {
  await Promise.all(page.items.map(loadTypeface));
}

/** Draws what lies on a page, without its paper. */
export function drawItems(context: Context, page: Page, size: { width: number; height: number }) {
  context.save();
  context.scale(size.width / PAGE_WIDTH, size.height / PAGE_HEIGHT);
  for (const item of page.items) paintText(context, item, page.paper);
  context.restore();
}

/** Draws a page to fill `size` pixels. Its typefaces must be loaded (loadPage). */
export function drawPage(context: Context, page: Page, size: { width: number; height: number }) {
  context.save();
  context.scale(size.width / PAGE_WIDTH, size.height / PAGE_HEIGHT);
  paintPaper(context, page.paper, page.id);
  context.restore();
  drawItems(context, page, size);
}
