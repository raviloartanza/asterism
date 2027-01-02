/**
 * The shapes of the cut-outs a page shows, told by whoever keeps them, as the photos are
 * (photos.ts). A line is gone round once and kept: a cut-out's line never changes.
 */
import { boundsOf, type Point } from "@/book/cut-line";
import type { Cutout } from "@/book/types";
import { dieOf, smoothPath } from "@/stickers/edge";

export type Shape = {
  /** The stored photo it lies over. */
  photo: string;
  /** What of the photo it is, in the photo's own pixels. */
  box: { x: number; y: number; width: number; height: number };
  /** The line, and the paper round it, about the middle of the box, in the photo's pixels. */
  line: Point[];
  die: Point[];
  /** The two as paths, made when they are first painted. */
  paths?: { line: Path2D; die: Path2D };
  /** The paper's outline as the path of an element, made when one first wants it. */
  d?: string;
};

let find: (id: string) => Cutout | undefined = () => undefined;
const shapes = new WeakMap<Cutout["line"], Shape | null>();

/** Where the cut-outs come from, told by the application. */
export function serveCutouts(from: typeof find) {
  find = from;
}

function made({ photo, line }: Cutout): Shape | null {
  const box = boundsOf(line);
  if (!(box.width >= 1 && box.height >= 1)) return null;
  const about = line.map(([x, y]): Point => [x - box.x - box.width / 2, y - box.y - box.height / 2]);
  return { photo, box, line: about, die: dieOf(line) };
}

/** The shape of a cut-out by its own record. */
export function shapeOf(cutout: Cutout): Shape | null {
  let shape = shapes.get(cutout.line);
  if (shape === undefined) shapes.set(cutout.line, (shape = made(cutout)));
  return shape;
}

export const cutoutOf = (id: string) => find(id);

/** The shape a sticker on a page shows; null where its cut-out is not there. */
export function shapeFor(id: string): Shape | null {
  const cutout = find(id);
  return cutout ? shapeOf(cutout) : null;
}

export const pathsOf = (shape: Shape) => (shape.paths ??= { line: smoothPath(shape.line), die: smoothPath(shape.die) });

/** A closed run of points as the path of an SVG element. */
export const pathData = (points: readonly Point[]) =>
  points.length ? `M${points.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join("L")}Z` : "";

export const outlineData = (shape: Shape) => (shape.d ??= pathData(shape.die));
