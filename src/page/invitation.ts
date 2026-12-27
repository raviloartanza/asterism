/**
 * The line printed on the first page of a book without any item (PRD FR-10). The flat page
 * and the sheet paint it over the paper; drawPage does not, so it is in nothing exported.
 */
import { inkOn, PAGE_HEIGHT, PAGE_WIDTH, PAPER_INK, type Book, type Paper } from "@/book/types";
import { pageColour } from "./colours";

export const INVITATION = "Write, stick, draw. It's yours.";

export const invited = ({ pages }: { pages: readonly Book["pages"][number][] }, index: number) =>
  index === 0 && pages.every((page) => page.items.length === 0);

/** The face of the titles, as the page's styles name it. */
const face = () =>
  `400 52px ${getComputedStyle(document.documentElement).getPropertyValue("--font-fell-title").trim() || "serif"}`;

export async function loadInvitation() {
  try {
    // The typeface alone, as loadTypeface does it: next/font's stand-in is built on a font of
    // the device, and where the device has none the browser refuses the whole list. Where it
    // cannot be fetched at all, the line is printed in the stand-in.
    await document.fonts?.load(face().replace(/,.*$/, ""), INVITATION);
  } catch {}
}

/** In page units: a little below the middle, where lined paper has a line just under it. */
export function paintInvitation(context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, paper: Paper) {
  context.save();
  context.font = face();
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = pageColour(inkOn(PAPER_INK, paper.tone));
  // Faint beside what the visitor writes, and still 4.5:1 on grey paper.
  context.globalAlpha = 0.72;
  context.fillText(INVITATION, PAGE_WIDTH / 2, PAGE_HEIGHT / 2 + 4);
  context.restore();
}
