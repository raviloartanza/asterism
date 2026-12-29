/**
 * A text box as a page shows it (DESIGN.md, Typography): set on the lines of its paper by
 * the baseline its own typeface has. The flat page, the field being typed in, and drawPage
 * all take it from here, which is what keeps them alike.
 */
import type { Paper, TextBox } from "@/book/types";
import { offPaper, onPaper, pastLastLine, withinBottom } from "./geometry";
import { fontMetrics } from "./text-metrics";
import { fontOf } from "./typefaces";

const metricsOf = (box: TextBox) => fontMetrics(fontOf(box), box.size);

/** `stay`: where the paper's pace would pass the page's bottom, let it (see onPaper). */
export const shownOn = (box: TextBox, paper: Paper, stay = false) => onPaper(box, paper, metricsOf(box), stay);

/** What is kept of a box moved or changed as it was shown: its own spacing, where it was seen. */
export const keptFrom = (shown: TextBox, box: TextBox) => offPaper(shown, box.lineSpacing, metricsOf(shown));

/** Whether a box's last line would stand below the last of lined paper, where it is. */
export function passesLastLine(box: TextBox, paper: Paper) {
  const shown = shownOn(box, paper, true);
  return pastLastLine(shown, paper, metricsOf(shown));
}

/**
 * Whether a page holds a box where it is: above its foot, and on lined paper no lower than
 * its last line.
 */
export const stands = (box: TextBox, paper: Paper) =>
  withinBottom(shownOn(box, paper, true)) && !passesLastLine(box, paper);
