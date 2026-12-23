/** What a canvas knows about a font: the same numbers place the element's and the canvas's text. */
import type { TextBox } from "@/book/types";
import type { FontMetrics, Line } from "./geometry";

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

const BEFORE = { start: 0, middle: 0.5, end: 1 } as const;

/** The stroke under a line, drawn by us so that it is the same on the page and in an export. */
export function underlineOf(line: Line, box: TextBox, font: string) {
  const width = measure(font, line.text)?.width ?? 0;
  return {
    x: line.x - width * BEFORE[line.anchor],
    y: line.baseline + box.size * 0.1,
    width,
    height: Math.max(1, box.size * 0.06),
  };
}
