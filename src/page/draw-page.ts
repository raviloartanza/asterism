/**
 * The only code that draws a page on a canvas (docs/ARCHITECTURE.md, Components). The sheet
 * in the air and every export call it, which is what makes them equal to the page.
 */
import { inkOn, PAGE_HEIGHT, PAGE_WIDTH, type Page, type Paper, type Photo, type TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { drawFoil } from "./foil";
import { paintPhoto } from "./mounts";
import { paintPaper } from "./paper";
import { holdPhotos, type Held } from "./photos";
import { shownOn } from "./shown";
import { loadTypeface } from "./typefaces";
import { writeLines } from "./write-lines";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function paintText(context: Context, item: TextBox, paper: Paper) {
  const box = shownOn(item, paper);
  context.save();
  context.translate(box.x, box.y);
  context.rotate((box.tilt * Math.PI) / 180);
  context.translate(-box.width / 2, -box.height / 2);
  if (box.finish === "ink") {
    context.fillStyle = pageColour(inkOn(box.colour, paper.tone));
    writeLines(context, box);
  } else drawFoil(context, box, box.finish, paper.tone);
  context.restore();
}

function paintPrint(context: Context, item: Photo, paper: Paper, photos: Held | undefined, pixels: number) {
  context.save();
  context.translate(item.x, item.y);
  context.rotate((item.tilt * Math.PI) / 180);
  paintPhoto(context, item, photos?.of(item, pixels) ?? null, paper.tone, pixels);
  context.restore();
}

/**
 * Everything a page needs before it can be drawn at `size`: its typefaces and its photos. The
 * photos are given to drawPage and released once it has drawn.
 */
export async function loadPage(page: Page, size: { width: number; height: number }): Promise<Held> {
  const [photos] = await Promise.all([
    holdPhotos(page.items, size.width / PAGE_WIDTH),
    ...page.items.map((item) => item.kind === "text" && loadTypeface(item)),
  ]);
  return photos;
}

/** Draws what lies on a page, without its paper. */
export function drawItems(context: Context, page: Page, size: { width: number; height: number }, photos?: Held) {
  context.save();
  context.scale(size.width / PAGE_WIDTH, size.height / PAGE_HEIGHT);
  const pixels = size.width / PAGE_WIDTH;
  for (const item of page.items) {
    if (item.kind === "text") paintText(context, item, page.paper);
    else paintPrint(context, item, page.paper, photos, pixels);
  }
  context.restore();
}

/** Draws a page to fill `size` pixels. What it shows must be loaded (loadPage). */
export function drawPage(context: Context, page: Page, size: { width: number; height: number }, photos?: Held) {
  context.save();
  context.scale(size.width / PAGE_WIDTH, size.height / PAGE_HEIGHT);
  paintPaper(context, page.paper, page.id);
  context.restore();
  drawItems(context, page, size, photos);
}
