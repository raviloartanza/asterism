/**
 * The books as they stand in the room (DESIGN.md, Effects: Shelf hover): made by their
 * models, each baked into a few meshes, placed in its row, and leaned out under the pointer.
 * They are lit as they will be in hand, by no lamp of the room's (materials.ts, `bound`).
 */
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  ClippingGroup,
  Group,
  Matrix4,
  Mesh,
  Plane,
  PlaneGeometry,
  Texture,
  Vector3,
  type BufferGeometry,
  type Color,
  type DataTexture,
  type Material,
  type Object3D,
} from "three/webgpu";
import type { Model } from "@/book/types";
import { BOOK_MODELS } from "../books";
import type { BookBody, BookModel } from "../books/model";
import { matrixOf, newPlacement, onShelf } from "../books/place";
import type { BookLight } from "../materials";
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

type Standing = {
  book: ShelfBook;
  body: BookBody;
  group: Group;
  shade: Mesh;
  stand: Stand;
  /** How far it has leaned out, 0 to 1, and how far it is to. */
  leaned: number;
  owned: (BufferGeometry | Texture)[];
};

/** Gathers what a body shows, closed, into one mesh for each material; its labels stay. */
function bake(body: BookBody) {
  body.open(0, 0);
  body.group.updateMatrixWorld(true);
  const pieces = new Map<Material, BufferGeometry[]>();
  const labels: Mesh[] = [];
  body.group.traverseVisible((object) => {
    if (!(object instanceof Mesh)) return;
    if (object.userData.label) return void labels.push(object);
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    const material = object.material as Material;
    pieces.set(material, [...(pieces.get(material) ?? []), geometry]);
  });
  const group = new Group();
  const owned: BufferGeometry[] = [];
  for (const [material, geometries] of pieces) {
    const merged = mergeGeometries(geometries);
    geometries.forEach((geometry) => geometry.dispose());
    owned.push(merged);
    group.add(new Mesh(merged, material));
  }
  // Each label is placed as it was.
  for (const label of labels) {
    label.matrixWorld.decompose(label.position, label.quaternion, label.scale);
    group.add(label);
  }
  return { group, owned };
}

/** A board a row stands on, and where it rests: the books rise with it. */
export type Board = { object: Object3D; at: Vector3 };

export function shelfBooks({
  room,
  boards,
  colour,
  fibres,
  light,
  shade,
}: {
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
  const models = new Map<Model, ReturnType<BookModel>>();
  const standing = new Map<string, Standing>();
  const slid: [number, number] = [0, 0];
  let rows: [Row, Row] = [rowOf(framing, room, 0, MODEL_PLACES), rowOf(framing, room, 1, 0)];
  let hidden: string | null = null;
  let leaning: string | null = null;

  // Nothing of a row shows beyond the niche's sides, however far it has slid.
  const niches = boards.map(({ object }, row) => {
    const niche = new ClippingGroup();
    niche.clippingPlanes = [new Plane(new Vector3(1, 0, 0), -rows[row].left), new Plane(new Vector3(-1, 0, 0), rows[row].right)];
    object.add(niche);
    return niche;
  }) as [ClippingGroup, ClippingGroup];
  const world = new Matrix4();

  const floorShade = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const uv = floorShade.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + SHADE_CELLS.box) / 3);

  const place = (held: Standing) => {
    const { book, stand, body, group, shade: under } = held;
    const own = rows[book.row].stands[book.place];
    Object.assign(stand, own, { x: own.x - slid[book.row] });
    const board = boards[book.row].at;
    matrixOf(onShelf(stand, held.leaned, at), body, world);
    group.matrix.makeTranslation(-board.x, -board.y, -board.z).multiply(world);
    group.matrixWorldNeedsUpdate = true;
    group.visible = hidden !== book.key;
    under.visible = group.visible && stand.x > rows[book.row].left && stand.x < rows[book.row].right;
    under.position.set(stand.x + 0.012, stand.y + 0.002, stand.z - BOOK.depth / 2).sub(board);
    under.scale.set(stand.thickness + 0.09, 1, BOOK.depth + 0.12);
  };
  const at = newPlacement();

  const remove = (key: string) => {
    const held = standing.get(key)!;
    held.group.removeFromParent();
    held.shade.removeFromParent();
    held.owned.forEach((thing) => thing.dispose());
    held.body.dispose();
    standing.delete(key);
  };

  const make = (book: ShelfBook): Standing => {
    let model = models.get(book.model);
    if (!model) models.set(book.model, (model = BOOK_MODELS[book.model]({ colour, fibres, light, lit: false })));
    const stand = { ...rows[book.row].stands[book.place] };
    const body = model.make(stand.thickness / SCALE);
    const owned: (BufferGeometry | Texture)[] = [];
    const textureOf = (picture: ImageBitmap | null) => {
      if (!picture) return null;
      const texture = new Texture(picture);
      texture.flipY = false;
      texture.anisotropy = 8;
      texture.colorSpace = "srgb";
      texture.needsUpdate = true;
      owned.push(texture);
      return texture;
    };
    body.labels(textureOf(book.spine), textureOf(book.cover));
    const baked = bake(body);
    owned.push(...baked.owned);
    baked.group.matrixAutoUpdate = false;
    niches[book.row].add(baked.group);
    const under = new Mesh(floorShade, shade);
    under.userData.strength = 0.5;
    boards[book.row].object.add(under);
    return { book, body, group: baked.group, shade: under, stand, leaned: 0, owned };
  };

  return {
    /** The books on the shelf, in place of those that were; `away` is the one in hand. */
    set(list: ShelfBook[], away: string | null) {
      hidden = away;
      rows = [rowOf(framing, room, 0, MODEL_PLACES), rowOf(framing, room, 1, list.filter((book) => book.row === 1).length)];
      const kept = new Set(list.map((book) => book.key));
      for (const key of [...standing.keys()]) if (!kept.has(key)) remove(key);
      for (const book of list) {
        const was = standing.get(book.key);
        if (was && (was.book.title !== book.title || was.book.row !== book.row)) remove(book.key);
        else if (was) {
          // The book stands as it was made: the pictures sent again are not needed.
          book.spine?.close();
          book.cover?.close();
        }
        const held = standing.get(book.key) ?? make(book);
        held.book = book;
        standing.set(book.key, held);
        place(held);
      }
    },
    lean(key: string | null) {
      leaning = key;
    },
    slide(row: 0 | 1, offset: number) {
      slid[row] = offset;
      for (const held of standing.values()) if (held.book.row === row) place(held);
    },
    /** Takes a book off the shelf, or puts it back; a model's place stays filled. */
    lift(key: string | null) {
      hidden = key !== null && standing.get(key)?.book.row === 1 ? key : null;
      for (const held of standing.values()) place(held);
    },
    leanedOf: (key: string) => standing.get(key)?.leaned ?? 0,
    /** Whether a book is still on its way out or back. */
    moving() {
      for (const [key, held] of standing) if (held.leaned !== (key === leaning ? 1 : 0)) return true;
      return false;
    },
    /** Moves every leaning book on by `elapsed` of the `lasts` a whole lean takes. */
    tick(elapsed: number, lasts: number) {
      for (const [key, held] of standing) {
        const to = key === leaning ? 1 : 0;
        if (held.leaned === to) continue;
        const step = lasts ? elapsed / lasts : 1;
        held.leaned = to ? Math.min(1, held.leaned + step) : Math.max(0, held.leaned - step);
        place(held);
      }
    },
    dispose() {
      for (const key of [...standing.keys()]) remove(key);
      niches.forEach((niche) => niche.removeFromParent());
      models.forEach((model) => model.dispose());
      floorShade.dispose();
    },
  };
}
