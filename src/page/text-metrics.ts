/** What a canvas knows about a font: the same numbers place the element's and the canvas's text. */
import type { TextBox } from "@/book/types";
import { layoutLines, type FontMetrics, type Line } from "./geometry";

let ruler: CanvasRenderingContext2D | null | undefined;

function measure(font: string, text: string): TextMetrics | null {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return null;
  ruler.font = font;
  return ruler.measureText(text);
}

export function fontMetrics(font: string, size: number): FontMetrics {
  const found = measure(font, "Hg");
  // Without a canvas (a test without a browser) the usual shape of a font stands in.
  if (!found) return { ascent: size * 0.8, descent: size * 0.2 };
  return { ascent: found.fontBoundingBoxAscent, descent: found.fontBoundingBoxDescent };
}

/** How much of a line's width lies before the place it is set by. */
export const BEFORE = { start: 0, middle: 0.5, end: 1 } as const;

let wide: CanvasRenderingContext2D | null | undefined;

/**
 * How wide the browser sets a line, its letters' room with it. The ruler is set as the page and
 * the field are, with advances as the font gives them: left alone, a canvas fits them to this
 * size's pixels, and a line measured so stands off by some units. With room between them the
 * letters are set one by one, each from its own width and leaning into no other: Safari's engine
 * does so on the page whatever it is told, so every engine does.
 */
function widthOf(font: string, text: string, spacing: number): number {
  wide ??= document.createElement("canvas").getContext("2d");
  if (!wide) return 0;
  Object.assign(wide, { textRendering: "geometricPrecision", fontKerning: "normal" });
  wide.font = font;
  if (!spacing) return wide.measureText(text).width;
  let width = 0;
  for (const letter of graphemes(text)) width += wide.measureText(letter).width + spacing;
  return width;
}

/** Made once: making one costs more than a line's cutting. */
let segmenter: Intl.Segmenter | undefined;

/** Characters as a reader sees them, so that an emoji or an accent is never split. */
export const graphemes = (text: string): string[] =>
  typeof Intl.Segmenter === "function"
    ? Array.from((segmenter ??= new Intl.Segmenter()).segment(text), (part) => part.segment)
    : Array.from(text);

/**
 * Where a line begins and how wide the browser sets it, the room between its letters with it:
 * each letter has its room after it, the last one too, in the field and so on the page.
 */
export function placed(line: Line, box: TextBox, font: string) {
  const spacing = box.size * box.letterSpacing;
  const width = widthOf(font, line.text, spacing);
  return { x: line.x - width * BEFORE[line.anchor], width, spacing };
}

/** The stroke under a line, drawn by us so that it is the same on the page and in an export. */
export function underlineOf(line: Line, box: TextBox, font: string) {
  return ruleUnder(line, box, placed(line, box, font));
}

/** The same, for a line that has been measured already. */
export function ruleUnder(line: Line, box: TextBox, { x, width, spacing }: { x: number; width: number; spacing: number }) {
  return {
    x,
    y: line.baseline + box.size * 0.1,
    // From the first letter to the last, and not into the room after it.
    width: width - (line.text ? spacing : 0),
    height: Math.max(1, box.size * 0.06),
  };
}

const ALIGNED = { start: "left", middle: "center", end: "right" } as const;

/**
 * How far a box's ink reaches past its sides, in page units: a handwritten last letter leans out
 * of its own width, and the selection frame stands clear of it.
 */
export function overhang(box: TextBox, font: string) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return 0;
  let most = 0;
  for (const line of layoutLines(box, fontMetrics(font, box.size))) {
    ruler.font = font;
    ruler.textAlign = ALIGNED[line.anchor];
    const ink = ruler.measureText(line.text);
    most = Math.max(most, ink.actualBoundingBoxLeft - line.x, line.x + ink.actualBoundingBoxRight - box.width);
  }
  // Left as it was found: every other measure is taken from a line's start.
  ruler.textAlign = "start";
  return most;
}
