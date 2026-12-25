/**
 * A book's title (PRD FR-08; DESIGN.md, Interface Components, Title field): what is kept of
 * what was typed, and how it breaks on the cover. The measuring is given, so that the rules
 * need no browser.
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

/**
 * The lines of a title across `width` of the cover, and how much smaller than the cover's own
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
      // A word wider than the cover is broken where it must be; one letter always goes on.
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
