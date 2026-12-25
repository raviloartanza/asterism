/**
 * Where each spine shows on the screen (DESIGN.md, Layout and Spacing), in the room as the
 * camera has it at rest, or in the flat room: what the page lays its buttons over, and what a
 * book leaves from and comes back to.
 */
import { DESCRIPTIONS } from "@/book/models";
import { MODELS, type Book, type Model } from "@/book/types";
import type { Rect, Stand, ViewSize } from "@/scene";
import { flatProjection } from "./flat-room";
import type { Kit } from "./use-room";

export type Row = 0 | 1;

/** What the shelf needs to know of a book of the visitor's: its record says it (no page is read). */
export type ShelfEntry = Pick<Book, "id" | "model" | "title">;

export type Spot = {
  /** A model's name for a blank book, its own id for one of the visitor's. */
  key: string;
  model: Model;
  title: string;
  row: Row;
  place: number;
  stand: Stand;
  /** The spine, in the stage's pixels, with its row not slid. */
  rect: Rect;
  /** How wide the spine's label is, in units of book space. */
  across: number;
};

export type Niche = {
  row: Row;
  left: number;
  right: number;
  /** From the head of a book to its foot. */
  top: number;
  bottom: number;
  /** How far the row slides, in pixels, and how many pixels make one of the world's units. */
  slides: number;
  perUnit: number;
};

/** How wide the label is on the spine of a book `thickness` deep, in units of book space. */
const acrossOf = (kit: Kit, thickness: number, model: Model) => (thickness / kit.SCALE) * DESCRIPTIONS[model].spine.share;

/** The same for the shelf as built for `view`, where only the model is told: each has its own depth. */
export const labelAcross = (kit: Kit, view: ViewSize, model: Model) =>
  acrossOf(kit, kit.thicknessOn(kit.framingFor(view)) * DESCRIPTIONS[model].thickness, model);

/** `builtFor` is the view the drawn room was built for; the flat one is drawn for `size`. */
export function shelfSpots(kit: Kit, size: ViewSize, books: readonly ShelfEntry[], flat: boolean, builtFor: ViewSize | null) {
  const framing = kit.framingFor(flat ? size : (builtFor ?? size));
  const room = kit.drawRoom(framing);
  const rows = [
    kit.rowOf(framing, room, 0, MODELS),
    kit.rowOf(framing, room, 1, books.map((book) => book.model)),
  ] as const;

  let rectOf: (stand: Stand) => Rect;
  let xOf: (x: number, y: number, z: number) => number;
  let perUnit: number;
  if (flat) {
    const project = flatProjection(kit, size);
    perUnit = project.scale * 100;
    xOf = (x) => project.x(x * 100);
    rectOf = ({ x, y, thickness }) => {
      const [width, height] = [thickness * perUnit, kit.BOOK.height * perUnit];
      return { x: project.x(x * 100) - width / 2, y: project.shelfY(-y * 100) - height, width, height };
    };
  } else {
    const pose = kit.shelfPose(framing, size);
    const on = (x: number, y: number, z: number) => kit.project(pose, size, [x, y, z]);
    const z = rows[0].stands[0].z;
    perUnit = on(1, 0, z).x - on(0, 0, z).x;
    xOf = (x, y, depth) => on(x, y, depth).x;
    rectOf = (stand) => kit.spineRect(stand, pose, size);
  }

  const spot = (key: string, model: Model, title: string, row: Row, place: number): Spot => {
    const stand = rows[row].stands[place];
    const across = acrossOf(kit, stand.thickness, model);
    return { key, model, title, row, place, stand, rect: rectOf(stand), across };
  };
  const spots = [
    ...MODELS.map((model, place) => spot(model, model, "", 0, place)),
    ...books.map((book, place) => spot(book.id, book.model, book.title, 1, place)),
  ];

  const nicheOf = (row: Row): Niche => {
    const niche = room.rows[row];
    const floor = -niche.floor / 100;
    // Any place of the row stands at the floor's height and the spines' depth.
    const sample = rows[0].stands[0];
    const foot = rectOf({ ...sample, y: floor, lean: 0 });
    return {
      row,
      left: xOf(rows[row].left, floor, sample.z),
      right: xOf(rows[row].right, floor, sample.z),
      top: foot.y,
      bottom: foot.y + foot.height,
      slides: rows[row].slides * perUnit,
      perUnit,
    };
  };

  return { spots, niches: [nicheOf(0), nicheOf(1)] as const };
}
