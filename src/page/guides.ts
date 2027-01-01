/**
 * The guide lines (DESIGN.md, Effects: Guide line): what a dragged item meets, and how it
 * leans onto it for a moment. Plain sums in page units.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, type Item, type Paper } from "@/book/types";
import { bounds } from "./geometry";
import { outerOf } from "./item-box";
import { RULES } from "./rules";
import { shownOn } from "./shown";

/** How near a line holds a box, and how far it must be drawn to be let go, in page units. */
export type Pull = { hold: number; release: number };
export const PULL: Record<"mouse" | "finger", Pull> = {
  mouse: { hold: 8, release: 12 },
  finger: { hold: 12, release: 16 },
};
/** The same for a tilt, in degrees, at each eighth of a turn. */
const LEAN = { hold: 3, release: 5 };
/** The room a page keeps at its edges: where writing ends that is not given a width. */
const MARGIN = 72;

/** What holds a box now: a line across, a line down, and a tilt. */
export type Held = { x: number | null; y: number | null; tilt: number | null };
export const FREE: Held = { x: null, y: null, tilt: null };

type Box = { x: number; y: number; width: number; height: number; tilt: number };
export type Around = { others: Box[]; paper: Paper };

/** The lines a box can meet: the page's middle and margins, and the other items'. */
export function guidesOf({ others, paper }: Around) {
  const x = [PAGE_WIDTH / 2, MARGIN, PAGE_WIDTH - MARGIN];
  const y = [PAGE_HEIGHT / 2, MARGIN, PAGE_HEIGHT - MARGIN];
  if (paper.kind === "lined") x.push(RULES.margin);
  for (const other of others) {
    const { left, top, right, bottom } = bounds(other);
    x.push(left, (left + right) / 2, right);
    y.push(top, (top + bottom) / 2, bottom);
  }
  return { x, y };
}

/**
 * Which line holds one of these places, and how far the place is from it: the nearest one
 * within reach, the line that holds already reaching a little further.
 */
export function lean(places: number[], lines: number[], held: number | null, { hold, release }: Pull) {
  let best: { by: number; at: number } | null = null;
  // Where two are as near, the first place wins: a box's middle before its edges.
  for (const place of places) {
    for (const at of lines) {
      const by = at - place;
      if (Math.abs(by) > (at === held ? release : hold)) continue;
      if (!best || Math.abs(by) < Math.abs(best.by)) best = { by, at };
    }
  }
  return best;
}

/** An item as it is moved, leaning onto what it meets. On ruled paper writing's lines come first. */
export function guideMove<T extends Item>(box: T, around: Around, held: Held, pull: Pull) {
  const { left, top, right, bottom } = bounds(outerOf(box));
  const lines = guidesOf(around);
  const across = lean([(left + right) / 2, left, right], lines.x, held.x, pull);
  const ruled = box.kind === "text" && box.tilt === 0 && (around.paper.kind === "lined" || around.paper.kind === "squared");
  let down: { by: number; at: number | null } | null;
  if (ruled) {
    // Where the paper would set it, were it let go here: the paper's line shows itself.
    const by = shownOn(box, around.paper).y - box.y;
    down = Math.abs(by) <= pull.release ? { by, at: null } : null;
  } else {
    down = lean([(top + bottom) / 2, top, bottom], lines.y, held.y, pull);
  }
  return {
    box: { ...box, x: box.x + (across?.by ?? 0), y: box.y + (down?.by ?? 0) },
    held: { x: across?.at ?? null, y: down?.at ?? null, tilt: null } satisfies Held,
  };
}

/** A tilt as it is turned: it leans at level, at the diagonals, and upright. */
export function guideTilt(tilt: number, held: number | null): number {
  const at = Math.round(tilt / 45) * 45;
  return Math.abs(tilt - at) <= (at === held ? LEAN.release : LEAN.hold) ? at : tilt;
}
