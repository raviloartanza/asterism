/**
 * A box's words and their underlines on a canvas, in the box's own units from its first
 * corner: as drawPage draws them, and as foil is cut from them.
 */
import type { TextBox } from "@/book/types";
import { layoutLines } from "./geometry";
import { fontMetrics, graphemes, placed, underlineOf } from "./text-metrics";
import { fontOf } from "./typefaces";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const ALIGN = { start: "left", middle: "center", end: "right" } as const;

/** In the colour the context is set to fill with, or, stroked, their outlines in its line. */
export function writeLines(context: Context, box: TextBox, how: "fill" | "stroke" = "fill") {
  const font = fontOf(box);
  context.font = font;
  context.textBaseline = "alphabetic";
  // Advances as the font gives them, not fitted to this size's pixels: as the page does.
  Object.assign(context, { textRendering: "geometricPrecision", fontKerning: "normal" });
  for (const line of layoutLines(box, fontMetrics(font, box.size))) {
    if (!box.letterSpacing) {
      context.textAlign = ALIGN[line.anchor];
      context[`${how}Text`](line.text, line.x, line.baseline);
    } else {
      // Letter by letter, each after the one before and its room. A canvas asked for the whole
      // line shapes it in ways the page does not, and differently in each engine.
      const { x: from, spacing } = placed(line, box, font);
      let x = from;
      context.textAlign = "left";
      for (const letter of graphemes(line.text)) {
        context[`${how}Text`](letter, x, line.baseline);
        x += context.measureText(letter).width + spacing;
      }
    }
    if (box.underline && line.text) {
      const under = underlineOf(line, box, font);
      context[`${how}Rect`](under.x, under.y, under.width, under.height);
    }
  }
}
