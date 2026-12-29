/**
 * The line breaks the browser makes (docs/ARCHITECTURE.md, Components, Text). A copy of the
 * text field, neither scaled nor tilted, is laid out and asked where each character went.
 */
import type { TextBox } from "@/book/types";
import { fontOf } from "./typefaces";

/** The text field and its copy are laid out by these, so they break at the same places. */
export function textStyle(box: Pick<TextBox, "typeface" | "size" | "weight" | "italic" | "lineSpacing">) {
  return {
    font: fontOf(box),
    lineHeight: `${box.size * box.lineSpacing}px`,
    letterSpacing: "normal",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    wordBreak: "normal",
    textRendering: "geometricPrecision",
    fontKerning: "normal",
    tabSize: 4,
  } as const;
}

let copy: HTMLDivElement | undefined;

function copyFor(box: Parameters<typeof measureLines>[1]) {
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

/** Characters as a reader sees them, so that an emoji or an accent is never split. */
const graphemes = (text: string): string[] =>
  typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(text), (part) => part.segment)
    : Array.from(text);

export function measureLines(
  text: string,
  box: Pick<TextBox, "width" | "typeface" | "size" | "weight" | "italic" | "lineSpacing">,
): string[] {
  const element = copyFor(box);
  const half = (box.size * box.lineSpacing) / 2;
  const range = document.createRange();
  const lines: string[] = [];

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
      const top = rects?.[rects.length - 1]?.top;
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
  return lines;
}
