/**
 * The books as they stand in the room (DESIGN.md, Effects: Shelf hover): made by their models,
 * each placed in its row and leaned out under the pointer. All the books of a model are drawn
 * at once, the labels off one atlas, and only those in view (books/shelved.ts). They are lit
 * as they will be in hand, by no lamp of the room's (materials.ts, `boundMany`).
 */
import {
  ClippingGroup,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Plane,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Color,
  type DataTexture,
  type Material,
  type Object3D,
} from "three/webgpu";
import { MODELS, type Model } from "@/book/types";
import { BOOK_MODELS } from "../books";
import type { BookModel } from "../books/model";
import { matrixOf, newPlacement, onShelf } from "../books/place";
import { shelved } from "../books/shelved";
import { boundMany, labelsMany, type BookLight } from "../materials";
import { labelAtlas } from "./atlas";
import { SHADE_CELLS } from "./cells";
import type { Room } from "./drawing";
import { BOOK, MODEL_PLACES, rowOf, SCALE, type Row, type Stand } from "./rows";

export type ShelfBook = {
  /** A model's name for a blank book, its own id for one of the visitor's. */
  key: string;
  model: Model;
  /** 0 the models above, 1 the visitor's books below; and its place, from the left. */
  row: 0 | 1;
  place: number;
  /** What its labels say; a book whose title has changed is made again. */
  title: string;
  /** The pictures of its labels, their rows from the head down. */
  spine: ImageBitmap | null;
  cover: ImageBitmap | null;
};

/** All the books of a model that are as thick as one another: drawn together. */
type Kind = {
  spineAt: number;
  middle: number;
  meshes: InstancedMesh[];
  matrices: InstancedBufferAttribute;
  spines: InstancedBufferAttribute;
  covers: InstancedBufferAttribute;
  materials: Material[];
  geometries: BufferGeometry[];
  count: number;
};

type Standing = {
  book: ShelfBook;
  kind: Kind;
  stand: Stand;
  /** How far it has leaned out, 0 to 1. */
  leaned: number;
  /** Its place in the atlas, once it has been in view, and where its pictures lie there. */
  seat: number | null;
  labels: Float32Array;
};

/** A board a row stands on, and where it rests: the books rise with it. */
export type Board = { object: Object3D; at: Vector3 };

/** A book this far outside the niche may still show in it, leaned out. */
const SPARE = 0.1;

const shown = (object: Object3D | null): boolean => !object || (object.visible && shown(object.parent));

export function shelfBooks({
  into,
  room,
  boards,
  colour,
  fibres,
  light,
  shade,
}: {
  /** What the books are added to: the room's stage, whose measures are the world's. */
  into: Object3D;
  room: Room;
  /** The upper row's board and the lower's. */
  boards: [Board, Board];
  colour: (name: string) => Color;
  fibres: DataTexture;
  light: BookLight;
  /** The room's baked shade, its strength told by each mesh. */
  shade: Material;
}) {
  const { framing } = room;
  let rows: [Row, Row] = [rowOf(framing, room, 0, MODELS), rowOf(framing, room, 1, 0)];
  /** The most books in view at once: the models above, and what the row below has room for. */
  const [one, two] = rowOf(framing, room, 1, 2).stands;
  const places = MODEL_PLACES + Math.ceil((rows[1].right - rows[1].left) / (two.x - one.x)) + 2;

  const models = new Map<Model, ReturnType<BookModel>>();
  const kinds = new Map<string, Kind>();
  const standing = new Map<string, Standing>();
  const slid: [number, number] = [0, 0];
  let hidden: string | null = null;
  let leaning: string | null = null;

  const atlas = labelAtlas(places);
  const labelled = labelsMany(light, atlas.map);
  const seats = Array.from({ length: places }, (_, seat) => places - 1 - seat);

  // Nothing of a row shows beyond the niche's sides, however far it has slid; the two rows'
  // sides are the same.
  const niche = new ClippingGroup();
  niche.clippingPlanes = [new Plane(new Vector3(1, 0, 0), -rows[0].left), new Plane(new Vector3(-1, 0, 0), rows[0].right)];
  into.add(niche);

  const floorShade = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const uv = floorShade.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + SHADE_CELLS.box) / 3);
  const shades = new InstancedMesh(floorShade, shade, places);
  shades.userData.strength = 0.5;
  shades.instanceMatrix.setUsage(DynamicDrawUsage);
  shades.frustumCulled = false;
  shades.count = 0;
  into.add(shades);

  const instanced = (items: number, size: number) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(items * size), size);
    attribute.setUsage(DynamicDrawUsage);
    return attribute;
  };

  const kindOf = (model: Model, thickness: number): Kind => {
    const key = `${model}:${thickness}`;
    const known = kinds.get(key);
    if (known) return known;
    let made = models.get(model);
    if (!made) models.set(model, (made = BOOK_MODELS[model]({ colour, fibres, light, lit: false })));
    const body = made.make(thickness / SCALE);
    const { parts, labels } = shelved(body);
    const [matrices, spines, covers] = [instanced(places, 16), instanced(places, 4), instanced(places, 4)];
    labels.setAttribute("spineAt", spines);
    labels.setAttribute("coverAt", covers);
    const materials = parts.map((part) => boundMany(light, part));
    const geometries = [...parts.map((part) => part.geometry), labels];
    const meshes = geometries.map((geometry, i) => {
      const mesh = new InstancedMesh(geometry, materials[i] ?? labelled, places);
      mesh.instanceMatrix = matrices;
      mesh.frustumCulled = false;
      mesh.count = 0;
      niche.add(mesh);
      return mesh;
    });
    const kind = { spineAt: body.spineAt, middle: body.middle, meshes, matrices, spines, covers, materials, geometries, count: 0 };
    body.dispose();
    kinds.set(key, kind);
    return kind;
  };

  const inView = ({ x, thickness }: Stand, row: 0 | 1) =>
    x + thickness / 2 + SPARE > rows[row].left && x - thickness / 2 - SPARE < rows[row].right;

  /** Gives a book in view its place in the atlas, taking one from a book out of view. */
  const seated = (held: Standing) => {
    if (held.seat !== null) return;
    let seat = seats.pop();
    if (seat === undefined) {
      for (const other of standing.values()) {
        if (other.seat === null || inView(other.stand, other.book.row)) continue;
        seat = other.seat;
        other.seat = null;
        break;
      }
    }
    if (seat === undefined) return;
    held.seat = seat;
    atlas.paint(seat, held.book.spine, held.book.cover, held.labels);
  };

  const at = newPlacement();
  const [world, rise, back, under] = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()];
  const [spot, size] = [new Vector3(), new Vector3()];
  const straight = new Quaternion();

  /** Writes where every book in view stands, for the next frame. */
  const write = () => {
    for (const kind of kinds.values()) kind.count = 0;
    let shaded = 0;
    for (const held of standing.values()) {
      const { book, stand, kind } = held;
      const own = rows[book.row].stands[book.place];
      stand.x = own.x - slid[book.row];
      stand.y = own.y;
      stand.z = own.z;
      stand.thickness = own.thickness;
      stand.lean = own.lean;
      const board = boards[book.row];
      board.object.updateWorldMatrix(true, false);
      if (hidden === book.key || !shown(board.object) || !inView(stand, book.row) || kind.count >= places) continue;
      seated(held);
      // The book goes where its board has gone since it came to rest.
      rise.copy(board.object.matrixWorld).multiply(back.makeTranslation(-board.at.x, -board.at.y, -board.at.z));
      matrixOf(onShelf(stand, held.leaned, at), kind, world);
      world.premultiply(rise).toArray(kind.matrices.array, kind.count * 16);
      kind.spines.array.set(held.labels.subarray(0, 4), kind.count * 4);
      kind.covers.array.set(held.labels.subarray(4, 8), kind.count * 4);
      kind.count += 1;
      if (stand.x > rows[book.row].left && stand.x < rows[book.row].right && shaded < places) {
        spot.set(stand.x + 0.012, stand.y + 0.002, stand.z - BOOK.depth / 2);
        size.set(stand.thickness + 0.09, 1, BOOK.depth + 0.12);
        shades.setMatrixAt(shaded++, under.compose(spot, straight, size).premultiply(rise));
      }
    }
    for (const kind of kinds.values()) {
      for (const mesh of kind.meshes) mesh.count = kind.count;
      kind.matrices.needsUpdate = kind.spines.needsUpdate = kind.covers.needsUpdate = true;
    }
    shades.count = shaded;
    shades.instanceMatrix.needsUpdate = true;
  };

  const remove = (key: string) => {
    const held = standing.get(key)!;
    if (held.seat !== null) seats.push(held.seat);
    held.book.spine?.close();
    held.book.cover?.close();
    standing.delete(key);
  };

  /** Each board as it was when the books were last written. */
  const were = boards.map(() => ({ matrix: new Matrix4(), shown: true }));

  return {
    /** The books on the shelf, in place of those that were; `away` is the one in hand. */
    set(list: ShelfBook[], away: string | null) {
      hidden = away;
      const below = list.filter((book) => book.row === 1).sort((a, b) => a.place - b.place);
      rows = [rowOf(framing, room, 0, MODELS), rowOf(framing, room, 1, below.map((book) => book.model))];
      const kept = new Set(list.map((book) => book.key));
      for (const key of [...standing.keys()]) if (!kept.has(key)) remove(key);
      for (const book of list) {
        const was = standing.get(book.key);
        if (was && (was.book.title !== book.title || was.book.row !== book.row || was.book.model !== book.model)) remove(book.key);
        else if (was) {
          // The book stands as it was made: the pictures sent again are not needed.
          book.spine?.close();
          book.cover?.close();
          was.book = { ...book, spine: was.book.spine, cover: was.book.cover };
          was.stand = { ...rows[book.row].stands[book.place] };
          continue;
        }
        const stand = { ...rows[book.row].stands[book.place] };
        const kind = kindOf(book.model, stand.thickness);
        standing.set(book.key, { book, kind, stand, leaned: 0, seat: null, labels: new Float32Array(8) });
      }
      write();
    },
    lean(key: string | null) {
      leaning = key;
    },
    slide(row: 0 | 1, offset: number) {
      slid[row] = offset;
      write();
    },
    /** Takes a book off the shelf, or puts it back; a model's place stays filled. */
    lift(key: string | null) {
      hidden = key !== null && standing.get(key)?.book.row === 1 ? key : null;
      write();
    },
    leanedOf: (key: string) => standing.get(key)?.leaned ?? 0,
    /** Whether a book is still on its way out or back. */
    moving() {
      for (const [key, held] of standing) if (held.leaned !== (key === leaning ? 1 : 0)) return true;
      return false;
    },
    /** Moves every leaning book on by `elapsed` of the `lasts` a whole lean takes. */
    tick(elapsed: number, lasts: number) {
      let moved = false;
      for (const [key, held] of standing) {
        const to = key === leaning ? 1 : 0;
        if (held.leaned === to) continue;
        const step = lasts ? elapsed / lasts : 1;
        held.leaned = to ? Math.min(1, held.leaned + step) : Math.max(0, held.leaned - step);
        moved = true;
      }
      if (moved) write();
    },
    /** The boards have moved, or may have: the books go with them. */
    follow() {
      let moved = false;
      for (let row = 0; row < boards.length; row++) {
        const { object } = boards[row];
        object.updateWorldMatrix(true, false);
        const visible = shown(object);
        const was = were[row];
        if (visible === was.shown && was.matrix.equals(object.matrixWorld)) continue;
        was.shown = visible;
        was.matrix.copy(object.matrixWorld);
        moved = true;
      }
      if (moved) write();
    },
    dispose() {
      for (const key of [...standing.keys()]) remove(key);
      for (const kind of kinds.values()) {
        for (const mesh of kind.meshes) mesh.dispose();
        kind.geometries.forEach((geometry) => geometry.dispose());
        kind.materials.forEach((material) => material.dispose());
      }
      niche.removeFromParent();
      shades.removeFromParent();
      shades.dispose();
      models.forEach((model) => model.dispose());
      labelled.dispose();
      atlas.map.dispose();
      floorShade.dispose();
    },
  };
}
