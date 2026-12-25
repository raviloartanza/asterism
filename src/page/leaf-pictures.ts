/**
 * The pictures of the leaves that lift with the cover. The top one is the picture that rests;
 * a page nothing lies on looks like any other blank page of its paper, so such a picture is
 * used again and the cover does not wait for it to be painted.
 */
import { liftedSides, restingSides, type Layout, type Leaves, type Side } from "@/book/open-book";
import type { Page } from "@/book/types";
import type { Pictures } from "./pictures";

export async function leafPictures(
  picture: Pictures,
  pages: readonly Page[],
  { shown, page: size, fold }: Pick<Layout, "shown" | "page" | "fold">,
  first: number,
  resting: { left: HTMLCanvasElement | null; right: HTMLCanvasElement | null },
): Promise<Leaves<HTMLCanvasElement> | null> {
  const sides = liftedSides(first, shown, pages.length);
  if (!sides) return null;
  const bare = ({ index, face }: Side) => face === "blank" || pages[index].items.length === 0;
  const alike = (a: Side, b: Side) =>
    a.spine === b.spine && pages[a.index].paper.kind === pages[b.index].paper.kind && pages[a.index].paper.tone === pages[b.index].paper.tone;
  const blank: [Side, HTMLCanvasElement][] = [];
  const rested = restingSides(first, shown, pages.length);
  [resting.left, resting.right].forEach((canvas, i) => {
    const side = rested[i];
    if (side && canvas && bare(side)) blank.push([side, canvas]);
  });

  const of = async (side: Side) => {
    const kept = bare(side) && blank.find(([other]) => alike(other, side));
    if (kept) return kept[1];
    const made = await picture(pages[side.index], side.face, side.spine, size, fold);
    if (bare(side)) blank.push([side, made]);
    return made;
  };
  // One after the other: they are painted on the thread that answers the visitor.
  const over = resting.right ?? (await of(sides.over));
  const back = await of(sides.back);
  const below = sides.below && (await of(sides.below));
  const underside = sides.underside && (await of(sides.underside));
  const under = sides.under && (await of(sides.under));
  return { over, back, below, underside, under };
}
