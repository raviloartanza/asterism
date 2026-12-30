/**
 * The line breaks the browser makes (docs/ARCHITECTURE.md, Components, Text). A copy of the
 * text field, neither scaled nor tilted, is laid out and asked where each character went.
 */
import type { TextBox } from "@/book/types";
import { graphemes } from "./text-metrics";
import { fontOf } from "./typefaces";

/** The text field and its copy are laid out by these, so they break at the same places. */
export function textStyle(box: Pick<TextBox, "typeface" | "size" | "weight" | "italic" | "lineSpacing" | "letterSpacing">) {
  return {
    font: fontOf(box),
    lineHeight: `${box.size * box.lineSpacing}px`,
    letterSpacing: box.letterSpacing ? `${box.size * box.letterSpacing}px` : "normal",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    wordBreak: "normal",
    textRendering: "geometricPrecision",
    // Letters that stand apart lean into none, on the page as in a drawing (text-metrics.ts).
    fontKerning: box.letterSpacing ? "none" : "normal",
    fontVariantLigatures: box.letterSpacing ? "none" : "normal",
    // Nor takes another shape for its neighbour, as a hand's letters do (Caveat).
    fontFeatureSettings: box.letterSpacing ? '"calt" 0' : "normal",
    // A face the family does not have is not made up.
    fontSynthesis: "none",
    tabSize: 4,
  } as const;
}

let copy: HTMLDivElement | undefined;

function copyFor(box: Measured) {
  if (!copy?.isConnected) {
    copy = document.createElement("div");
    copy.setAttribute("aria-hidden", "true");
    Object.assign(copy.style, {
      position: "fixed",
      left: "-20000px",
      top: "0",
      padding: "0",
      border: "0",
      visibility: "hidden",
      textAlign: "left",
    });
    document.body.append(copy);
  }
  Object.assign(copy.style, textStyle(box), { width: `${box.width}px` });
  return copy;
}

type Measured = Pick<TextBox, "width" | "typeface" | "size" | "weight" | "italic" | "lineSpacing" | "letterSpacing">;

/**
 * The words broken into the box's width, and how wide the widest line of them is, its spaces
 * with it; no width where the browser lays nothing out.
 */
export function layOut(text: string, box: Measured): { lines: string[]; widest: number | undefined } {
  const element = copyFor(box);
  const half = (box.size * box.lineSpacing) / 2;
  const range = document.createRange();
  const lines: string[] = [];
  const from = element.getBoundingClientRect().left;
  let widest = 0;
  let blind = false;

  // One text node, written into: a node that comes or goes would have the whole document
  // restyled, which a width that is being dragged cannot afford.
  const node = (element.firstChild ?? element.appendChild(document.createTextNode(""))) as Text;
  for (const paragraph of text.split("\n")) {
    node.data = paragraph;
    let line = "";
    let lineTop: number | null = null;
    let at = 0;
    for (const grapheme of graphemes(paragraph)) {
      range.setStart(node, at);
      range.setEnd(node, at + grapheme.length);
      at += grapheme.length;
      // A browser without layout (a test) gives no boxes: the paragraph stays one line.
      const rects = range.getClientRects?.();
      const rect = rects?.[rects.length - 1];
      const top = rect?.top;
      if (rect) widest = Math.max(widest, rect.right - from);
      else blind = true;
      if (top !== undefined) {
        if (lineTop !== null && top - lineTop > half) {
          lines.push(line.trimEnd());
          line = "";
          lineTop = top;
        }
        lineTop ??= top;
      }
      line += grapheme;
    }
    lines.push(line.trimEnd());
  }
  node.data = "";
  return { lines, widest: blind ? undefined : widest };
}

export const measureLines = (text: string, box: Measured) => layOut(text, box).lines;
