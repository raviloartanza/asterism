/**
 * Where each book stands on the shelf (DESIGN.md, Layout and Spacing; PRD FR-04, FR-05):
 * spine out, the models in eight places of their own above, the visitor's books below. The
 * room draws them there, and the page lays its buttons over them. World units; no drawing.
 */
import { DESCRIPTIONS } from "@/book/models";
import type { Model } from "@/book/types";
import { TOP } from "../books/model";
import type { Room } from "./drawing";
import { project, type Framing, type Point, type Pose, type Rect, type View } from "./framing";

/** A closed book as it stands: its height, and how deep it goes into the shelf. */
export const BOOK = { height: 0.76, depth: 0.57 } as const;
export const MODEL_PLACES = 8;
/** The world's units in one unit of book space (books/model.ts). */
export const SCALE = BOOK.height / (2 * TOP);

/** A spine is as thick as it takes to be read and hit; on the narrowest screen, thicker. */
export const thicknessOn = ({ shelf }: Framing) => (shelf < 240 ? 0.28 : 0.2);

/** Between two books, and between a row's end and the niche's side. */
const GAP = 0.045;
const MARGIN = 0.06;
/** The spine's face stands this far forward. */
const FACE = 0.88;
/**
 * How each place leans, in radians, its top to the left where positive: put there by hand.
 * None leans so far past its neighbour that the two would cross.
 */
const LEANS = [2.4, 0.6, -0.5, 1.4, 0, -1.2, 0.3, 1.1].map((degrees) => (degrees * Math.PI) / 180);

export type Stand = {
  /** The middle of the spine's foot. */
  x: number;
  y: number;
  z: number;
  thickness: number;
  /** Turned about its foot, its top to the left where positive. */
  lean: number;
};

export type Row = {
  stands: Stand[];
  /** The niche's sides: nothing of a book shows beyond them. */
  left: number;
  right: number;
  /** How far the row slides to the left before its last book is all in sight. */
  slides: number;
};

/**
 * The places of a row: the models' above (`row` 0), the visitor's books below (1). `books` is
 * the model of each, from the left, whose own thickness it takes; or, where only the places
 * are asked for, how many.
 */
export function rowOf(framing: Framing, room: Room, row: 0 | 1, books: number | readonly Model[]): Row {
  const niche = room.rows[row];
  const [left, right] = [niche.left / 100, niche.right / 100];
  const usual = thicknessOn(framing);
  const thick = typeof books === "number" ? Array<number>(books).fill(1) : books.map((model) => DESCRIPTIONS[model].thickness);
  // The first book stands a little clear of the side, for its head to lean against it.
  let edge = left + MARGIN;
  const stands = thick.map((share, place) => {
    const thickness = usual * share;
    const x = edge + thickness / 2;
    edge = x + thickness / 2 + GAP;
    return { x, y: -niche.floor / 100, z: FACE, thickness, lean: LEANS[place % LEANS.length] };
  });
  const last = stands.at(-1);
  const slides = last ? Math.max(0, last.x + last.thickness / 2 - (right - MARGIN)) : 0;
  return { stands, left, right, slides };
}

/** Where a spine shows on the screen: as wide as at its foot, as tall as it stands. */
export function spineRect({ x, y, z, thickness, lean }: Stand, pose: Pose, view: View): Rect {
  const on = (point: Point) => project(pose, view, point);
  const top: Point = [x - BOOK.height * Math.sin(lean), y + BOOK.height * Math.cos(lean), z];
  const [from, to, foot, head] = [on([x - thickness / 2, y, z]), on([x + thickness / 2, y, z]), on([x, y, z]), on(top)];
  const width = to.x - from.x;
  return { x: (foot.x + head.x) / 2 - width / 2, y: head.y, width, height: foot.y - head.y };
}
