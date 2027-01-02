/**
 * What a mount's piece shows (DESIGN.md, Interface Components, Mount): not the whole photo but
 * its upper left part, near enough that edge, corner, tape, and tear are told apart at a glance.
 * The photo is painted as a print of one size, so that every mount is to scale with it.
 */
import type { Measure } from "@/book/photo";

/** The longer side the print is painted at, in page units. */
export const PRINT_LONG = 420;
/** What the piece shows of it, a side, in page units: a border is a tenth of that. */
const SEEN = 140;
/** Where the print's upper left corner stands in the piece, as a share of its side. */
const AT = 0.27;

/** The print as it is painted, and how its page units become those of a piece `tile` wide. */
export function nearView({ width, height }: Measure, tile: number) {
  const by = PRINT_LONG / Math.max(width, height);
  const print = { width: width * by, height: height * by };
  const scale = tile / SEEN;
  return { print, scale, dx: AT * tile + (print.width / 2) * scale, dy: AT * tile + (print.height / 2) * scale };
}
