/**
 * A book's title (PRD FR-08; DESIGN.md, Interface Components, Title field): what is kept of
 * what was typed, and how it breaks on a label. The measuring is given, so that the rules are
 * the same for the label the scene paints and for the one the flat room draws.
 */

export const TITLE_MAX = 60;
const LINES = 3;
/** How much smaller each try is, once a title no longer fits in three lines. */
const SMALLER = 0.9;

/** One space between words, none at the ends, and no more than sixty characters. */
export function cleanTitle(typed: string): string {
  const spaced = typed.replace(/\s+/g, " ").trim();
  if (spaced.length <= TITLE_MAX) return spaced;
  // A character written as two halves goes or stays whole.
  const cut = spaced.slice(0, TITLE_MAX);
  return (cut.isWellFormed() ? cut : cut.slice(0, -1)).trimEnd();
}

/** The name a list gives a book. */
export const titleShown = (title: string) => title || "Untitled";

/**
 * The lines of a title on a label `width` wide, and how much smaller than the label's own
 * lettering they are set: 1 while three lines are enough.
 */
export function titleLines(title: string, measure: (text: string) => number, width: number) {
  if (!title) return { lines: [] as string[], scale: 1 };
  let scale = 1;
  for (;;) {
    const lines = wrap(title, measure, width / scale);
    if (lines.length <= LINES) return { lines, scale };
    scale *= SMALLER;
  }
}

/** A spine takes two lines, and lettering no smaller than this share of its own, unless told. */
const SPINE_LINES = 2;
const SMALLEST_ON_SPINE = 0.66;
const CUT = "\u2026";

/**
 * The lines of a title along a spine `width` long: at the label's own size where two lines
 * hold it, else smaller, down to the share `smallest`, and only then cut short.
 */
export function spineLines(title: string, measure: (text: string) => number, width: number, smallest = SMALLEST_ON_SPINE) {
  if (!title) return { lines: [] as string[], scale: 1 };
  let scale = 1;
  let lines = wrap(title, measure, width);
  // A word is broken only where even the smallest size cannot hold it.
  const whole = () => title.split(" ").every((word) => measure(word) <= width / scale);
  while ((lines.length > SPINE_LINES || !whole()) && scale > smallest) {
    scale = Math.max(smallest, scale * SMALLER);
    lines = wrap(title, measure, width / scale);
  }
  if (lines.length <= SPINE_LINES) return { lines, scale };
  let last = lines[SPINE_LINES - 1];
  while (last.length > 1 && measure(last + CUT) > width / scale) last = last.slice(0, -1).trimEnd();
  return { lines: [...lines.slice(0, SPINE_LINES - 1), last + CUT], scale };
}

function wrap(title: string, measure: (text: string) => number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of title.split(" ")) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of word) {
      // A word wider than the label is broken where it must be; one letter always goes on.
      if (line && measure(line + letter) > width) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  if (line) lines.push(line);
  return lines;
}
