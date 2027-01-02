/**
 * How the tiles of a catalogue lie: in columns, each next tile under the shortest, so that no
 * gap is left under a wide one and what stands first is still read first. Plain sums.
 */

/** The least a column is wide, in CSS pixels, where there is room for more than two. */
const COLUMN = 136;

export const columnsFor = (width: number, gap: number) => Math.max(2, Math.floor((width + gap) / (COLUMN + gap)));

/** Where each tile of these heights lies, and how high all of them are together. */
export function pack(heights: readonly number[], columns: number, gap: number) {
  const ends = new Array<number>(columns).fill(0);
  const at = heights.map((height) => {
    const column = ends.indexOf(Math.min(...ends));
    const y = ends[column];
    ends[column] = y + height + gap;
    return { column, y };
  });
  return { at, height: Math.max(0, Math.max(...ends) - gap) };
}
