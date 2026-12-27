/**
 * The pictures of the two leaves that lift with the cover (DESIGN.md, Effects: Cover open), each
 * carrying its own pages. Painted before the movement starts. What is seen only while a leaf is
 * up is painted at half the size, and a page nothing lies on looks like any other blank page of
 * its paper, so one picture does for them all.
 */
import type { PagesShown } from "@/book/open-book";
import type { Page } from "@/book/types";
import { invited } from "./invitation";
import type { Face, Pictures } from "./pictures";

export type LeafPictures<T = HTMLCanvasElement> = {
  /** The leaf the cover takes with it: with two pages open it turns over to the left. */
  first: { front: T; back: T };
  /** The one that lifts and falls back. */
  second: { front: T; back: T };
  /** What lies on the right while the second leaf is up. */
  under: T;
};

type Size = { width: number; height: number };
type Resting = { left: HTMLCanvasElement | null; right: HTMLCanvasElement | null };

export async function leafPictures(
  picture: Pictures,
  pages: readonly Page[],
  { shown, page: size }: { shown: PagesShown; page: Size },
  /** The first page on view. */
  at: number,
  resting: Resting,
): Promise<LeafPictures> {
  const half = { width: size.width / 2, height: size.height / 2 };
  const kept = new Map<string, Promise<HTMLCanvasElement>>();
  // The page that bears the invitation looks like no other blank one.
  const written = (index: number) => index < pages.length && (pages[index].items.length > 0 || invited({ pages }, index));
  const paperOf = (index: number) => pages[Math.min(index, pages.length - 1)];
  const look = (index: number, spine: "left" | "right") => `${paperOf(index).paper.kind} ${paperOf(index).paper.tone} ${spine}`;
  // What already rests, where nothing is on it, is the blank page of its side.
  const blank = new Map<string, HTMLCanvasElement>();
  if (resting.right) {
    const index = shown === 2 ? at + 1 : at;
    if (!written(index)) blank.set(look(index, "left"), resting.right);
  }
  if (resting.left && !written(at)) blank.set(look(at, "right"), resting.left);

  /** A page's face, or blank paper where the book has no page there. One painting for each. */
  const of = (index: number, face: Face, spine: "left" | "right", as: Size = half) => {
    const bare = face === "blank" || !written(index);
    const rests = bare && blank.get(look(index, spine));
    if (rests) return Promise.resolve(rests);
    const key = bare ? `${look(index, spine)} ${as.width}` : `${index} ${face} ${spine} ${as.width}`;
    let made = kept.get(key);
    const invite = face === "page" && invited({ pages }, index);
    if (!made) kept.set(key, (made = picture(paperOf(index), bare ? "blank" : face, spine, as, invite)));
    return made;
  };

  const right = shown === 2 ? at + 1 : at;
  // One after the other: they are painted on the thread that answers the visitor.
  const first =
    shown === 2
      ? { front: await of(at, "blank", "left", size), back: resting.left ?? (await of(at, "page", "right", size)) }
      : { front: resting.right ?? (await of(at, "page", "left", size)), back: await of(at, "through", "right") };
  const second =
    shown === 2
      ? { front: resting.right ?? (await of(right, "page", "left", size)), back: await of(right, "through", "right") }
      : { front: await of(at + 1, "page", "left"), back: await of(at + 1, "through", "right") };
  const under = await of(shown === 2 ? at + 3 : at + 2, "page", "left");
  return { first, second, under };
}
