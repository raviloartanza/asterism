/**
 * A box's words and their underlines on a canvas, in the box's own units from its first
 * corner: as drawPage draws them, and as foil is cut from them.
 */
import type { TextBox } from "@/book/types";
import { layoutLines } from "./geometry";
import { BEFORE, fontMetrics, graphemes, ruleUnder, underlineOf } from "./text-metrics";
import { fontOf } from "./typefaces";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const ALIGN = { start: "left", middle: "center", end: "right" } as const;

/** Advances as the font gives them, not fitted to this size's pixels: as the page does. */
function asThePage(context: Context, font: string) {
  context.font = font;
  context.textBaseline = "alphabetic";
  Object.assign(context, { textRendering: "geometricPrecision", fontKerning: "normal" });
}

/**
 * A box's lines as they are to be painted: measured once, however often they are painted.
 * With room between them the letters are set one by one, each after the one before and its
 * room. A canvas asked for the whole line shapes it in ways the page does not, and
 * differently in each engine.
 */
export function setting(context: Context, box: TextBox) {
  const font = fontOf(box);
  asThePage(context, font);
  const spacing = box.size * box.letterSpacing;
  /** Each letter is measured once: a long box has few of them and many places for each. */
  const widths = new Map<string, number>();
  const widthOf = (letter: string) => {
    let width = widths.get(letter);
    if (width === undefined) widths.set(letter, (width = context.measureText(letter).width));
    return width;
  };
  const lines = layoutLines(box, fontMetrics(font, box.size)).map((line) => {
    const underlined = box.underline && line.text;
    if (!box.letterSpacing) return { line, letters: null, under: underlined ? underlineOf(line, box, font) : null };
    const cut = graphemes(line.text);
    const width = cut.reduce((sum, letter) => sum + widthOf(letter) + spacing, 0);
    const from = line.x - width * BEFORE[line.anchor];
    let x = from;
    const letters = cut.map((letter) => {
      const at = [letter, x] as const;
      x += widthOf(letter) + spacing;
      return at;
    });
    return { line, letters, under: underlined ? ruleUnder(line, box, { x: from, width, spacing }) : null };
  });
  return { font, lines };
}

/** In the colour the context is set to fill with, or, stroked, their outlines in its line. */
export function writeLines(context: Context, box: TextBox, how: "fill" | "stroke" = "fill", set = setting(context, box)) {
  asThePage(context, set.font);
  for (const { line, letters, under } of set.lines) {
    if (!letters) {
      context.textAlign = ALIGN[line.anchor];
      context[`${how}Text`](line.text, line.x, line.baseline);
    } else {
      context.textAlign = "left";
      for (const [letter, x] of letters) context[`${how}Text`](letter, x, line.baseline);
    }
    if (under) context[`${how}Rect`](under.x, under.y, under.width, under.height);
  }
}
