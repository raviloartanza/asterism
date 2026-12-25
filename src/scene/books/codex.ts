/**
 * A case-bound or stitched book as every model is put together (DESIGN.md, Book Models): two
 * boards, a block of leaves between them, what covers the spine, two labels, and how it opens.
 * A model says what each part is cut from and what it carries (its dress).
 *
 * Book space: one unit a page's width, the spine along x = 0, head up, front cover toward
 * +z; open, the pages are at z = 0.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
  ShapeGeometry,
  Texture,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FASTENING, type ModelDescription } from "@/book/models";
import { BINDING } from "@/book/open-book";
import { PAGE_WIDTH } from "@/book/types";
import { BY_NIGHT, bound } from "../materials";
import { contactPicture, cut, gather, gutterPicture, leafPicture, seeded } from "./kit";
import { BACK, BLOCK, BOARD, COVER, HEIGHT, TOP, type BookBody, type BookKit, type Fastening } from "./model";

const LAYERS = 4;
/** Where each thing lies under the open pages. */
export const DEPTH = { gutter: -0.0022, layer: 0.0052, endpaper: -0.0245, cover: -0.025 };
/** The block under each open page. */
export const SHALLOW = -DEPTH.cover;
/** Half the channel between the pages of a closed book. */
export const CLOSED_GUTTER = BINDING.gutter / PAGE_WIDTH;
/** How far the endpaper stops short of the boards' edge: what is turned over it shows. */
export const TURN_IN = 0.019;
export const HALF = HEIGHT / 2;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t;

/** The closed spine's cover at `s` from the back board's face to the cover's: across, and deep. */
export function around(s: number, front: number, bulge: number, out: { x: number; z: number }) {
  out.x = -0.004 - bulge * Math.sin(Math.PI * s) ** 0.55;
  out.z = BACK + (front - BACK) * s;
  return out;
}

/** The three open sides of a block: leaves seen edge on, none flush with the next. z runs 0 to 1. */
function walls(side: 1 | -1, fine: boolean, channel: number) {
  const ROWS = fine ? 16 : 6;
  const x0 = 0.25 * channel;
  const x1 = channel + 1 + BLOCK;
  const yb = HALF + BLOCK;
  const random = seeded(side > 0 ? 131 : 137);
  const stray = Array.from({ length: ROWS }, () => (random() - 0.5) * 0.005);
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  let run = 0;
  for (const [ax, ay, bx, by, pieces] of [
    [x0, -yb, x1, -yb, fine ? 10 : 4],
    [x1, -yb, x1, yb, fine ? 24 : 8],
    [x1, yb, x0, yb, fine ? 10 : 4],
  ] as const) {
    const length = Math.hypot(bx - ax, by - ay);
    const [nx, ny] = [(by - ay) / length, -(bx - ax) / length];
    const first = position.length / 3;
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces;
      const ragged = (random() - 0.5) * 0.0016;
      for (let row = 0; row < ROWS; row++) {
        const off = stray[row] + ragged;
        position.push(side * (ax + (bx - ax) * t + nx * off), ay + (by - ay) * t + ny * off, row / (ROWS - 1));
        normal.push(side * nx, ny, 0);
        uv.push(run + length * t, row / (ROWS - 1));
      }
    }
    for (let i = 0; i < pieces; i++) {
      for (let row = 0; row < ROWS - 1; row++) {
        const a = first + i * ROWS + row;
        const [b, c, d] = [a + ROWS, a + ROWS + 1, a + 1];
        // Wound so that the face looks outward on either side of the spine.
        if (side > 0) index.push(a, b, c, a, c, d);
        else index.push(a, c, b, a, d, c);
      }
    }
    run += length;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
}

/** The cover of the spine, with a cap at its head and foot: rounded when closed, flat when open. */
function spineCover(bulge: number) {
  const PIECES = 28;
  const rows = [-(TOP - 0.003), TOP - 0.003];
  const count = (PIECES + 1) * 2 + 2 * (PIECES + 2);
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const uv = new Float32Array(count * 2);
  const index: number[] = [];
  for (let i = 0; i <= PIECES; i++) {
    for (let j = 0; j < 2; j++) uv.set([(i / PIECES) * 0.42, rows[j]], (i * 2 + j) * 2);
    if (i < PIECES) index.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  }
  const caps = (PIECES + 1) * 2;
  for (let j = 0; j < 2; j++) {
    const first = caps + j * (PIECES + 2);
    for (let i = 0; i <= PIECES + 1; i++) uv.set([(i / PIECES) * 0.42, rows[j] + (i > PIECES ? 0.03 : 0)], (first + i) * 2);
    for (let i = 0; i < PIECES; i++) index.push(first + PIECES + 1, first + i, first + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setIndex(index);

  const at = { x: 0, z: 0 };
  const xs = new Float32Array(PIECES + 1);
  const zs = new Float32Array(PIECES + 1);
  /** `flat` 0 as closed, its cloth reaching `front`; 1 lying open. Allocates nothing. */
  const shape = (front: number, flat: number) => {
    for (let i = 0; i <= PIECES; i++) {
      around(i / PIECES, front, bulge, at);
      xs[i] = mix(at.x, 0.058 - (0.116 * i) / PIECES, flat);
      zs[i] = mix(at.z, DEPTH.endpaper + 0.0016, flat);
    }
    for (let i = 0; i <= PIECES; i++) {
      const [a, b] = [Math.max(0, i - 1), Math.min(PIECES, i + 1)];
      const [tx, tz] = [xs[b] - xs[a], zs[b] - zs[a]];
      const length = Math.hypot(tx, tz) || 1;
      for (let j = 0; j < 2; j++) {
        position.setXYZ(i * 2 + j, xs[i], rows[j], zs[i]);
        normal.setXYZ(i * 2 + j, -tz / length, 0, tx / length);
        position.setXYZ(caps + j * (PIECES + 2) + i, xs[i], rows[j], zs[i]);
        normal.setXYZ(caps + j * (PIECES + 2) + i, 0, j ? 1 : -1, 0);
      }
    }
    // Where each cap's ribs meet: just inside the block.
    for (let j = 0; j < 2; j++) {
      const hub = caps + j * (PIECES + 2) + PIECES + 1;
      position.setXYZ(hub, mix(0.006, 0, flat), rows[j], (zs[0] + zs[PIECES]) / 2);
      normal.setXYZ(hub, 0, j ? 1 : -1, 0);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
  return { geometry, shape };
}

/** A patch or a thread that lies along the closed spine's round, `out` clear of it. */
export function onSpine(front: number, bulge: number, from: number, to: number, y0: number, y1: number, out: number) {
  const PIECES = 16;
  const at = { x: 0, z: 0 };
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  for (let i = 0; i <= PIECES; i++) {
    around(from + ((to - from) * i) / PIECES, front, bulge, at);
    for (const [y, v] of [
      [y0, 1],
      [y1, 0],
    ]) {
      position.push(at.x - out, y, at.z);
      normal.push(-1, 0, 0);
      // Seen from outside, the picture reads across toward the cover, its head up.
      uv.push(i / PIECES, v);
    }
    if (i < PIECES) index.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * What every model is made of besides its own stuffs: the paper of its leaves, the shade it
 * casts, and its labels' material. Made once for a renderer.
 */
export function stuffs(kit: BookKit) {
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T) => {
    owned.push(thing);
    return thing;
  };
  const colour = kit.colour;
  type Options = Parameters<typeof bound>[1];
  const card = (options: Options) => keep(bound(kit.light, options, kit.lit).material);

  // Shape geometry takes its coordinates for its picture's, so the fibre is tiled by them.
  const fibres = keep(kit.fibres.clone());
  fibres.repeat.set(2.4, 2.4);
  fibres.needsUpdate = true;
  const paper = (shade: number) =>
    card({ colour: colour("white").clone().multiplyScalar(shade), normals: fibres, relief: 0.35 });
  const hollow = card({ colour: colour("black").clone(), roughness: 1 });
  const gutterCard = card({ map: keep(gutterPicture(colour)), normals: fibres, relief: 0.25 });
  const edges = card({ colour: colour("day-kraft").clone().multiplyScalar(0.72), roughness: 0.95 });
  const leafMap = keep(leafPicture(colour("white").clone().multiplyScalar(0.86)));
  const leaves = card({ map: leafMap, roughness: 0.95 });
  const sheets = Array.from({ length: LAYERS }, (_, layer) => paper(0.985 - layer * 0.035));
  const shadeOf = (spread: number, strength: number) => {
    const map = keep(contactPicture(colour, spread));
    return keep(new MeshBasicNodeMaterial({ map, transparent: true, depthWrite: false, opacity: strength, side: DoubleSide }));
  };
  const underBlock = shadeOf(0.09, 0.42);
  return {
    colour,
    card,
    keep,
    fibres,
    hollow,
    gutterCard,
    edges,
    leaves,
    /** The picture of leaves seen edge on, for a model that shows them in a tone of its own. */
    leafMap,
    sheets,
    underCover: () => shadeOf(0.07, 0.34),
    underBlock,
    /** The material of a label, whose picture the page paints; `gain` and `slip` as in materials.ts. */
    label: (gain: number, slip?: [number, number, number, number]) =>
      bound(kit.light, { map: new Texture(), cut: true, tint: new Color().setScalar(gain), slip }, kit.lit),
    dispose() {
      owned.forEach((thing) => thing.dispose());
    },
  };
}
export type Stuffs = ReturnType<typeof stuffs>;

/** Puts a piece into the book; `casts` where the hand's lamp is to cast its shadow. */
export type Add = (into: Object3D, geometry: BufferGeometry, material: Material, x?: number, y?: number, z?: number, casts?: boolean) => Mesh;

/** The closed book, as its model dresses it. */
export type Shut = {
  /** The book's two halves. What is put on a board is put at its outer face, z = BACK, the front's toward -x. */
  back: Object3D;
  front: Object3D;
  /** Seen only shut: what lies over the spine, placed by `around`. */
  spine: Object3D;
  /** The book itself: what is put on it is seen however far it is open. */
  whole: Object3D;
  /** The cover's outer face, and the leaves between the boards. */
  face: number;
  block: number;
  /** In hand the book is near; on the shelf it is cut coarser to the same look. */
  fine: boolean;
  add: Add;
  keep: <T extends { dispose(): void }>(thing: T) => T;
};

/** The open book's fold, made again whenever its channel changes. */
export type Fold = {
  /** Half the channel between the pages. */
  gutter: number;
  /** Puts a piece into the fold: it is drawn with all the others of its material. */
  add: (geometry: BufferGeometry, material: Material, x?: number, y?: number, z?: number, casts?: boolean) => Mesh;
  fine: boolean;
};

/** One board as it is cut now: the channel between the pages sets how far it reaches. */
export type Board = {
  /** -1 the front board, whose length runs toward -x; 1 the back. */
  side: 1 | -1;
  reach: number;
  inside: boolean;
  /** Lays a flat piece on the board, at this depth. */
  add: (geometry: BufferGeometry, material: Material, z: number) => Mesh;
};

export type Dress = {
  /** How far its back rounds out, closed. */
  bulge: number;
  /**
   * How its boards are cut: how round their corners, how soft their edges, how their sides
   * stray; and whether what covers them is one picture, wrapped round their edges: smeared
   * across them, or, for a grain that would show the smear, carried on round them.
   */
  cut: { round: number; bevel: number; wander: number; wrap?: boolean | "round" };
  /** The boards' paint, and the shut cover's face with its light painted on. */
  boards: Material;
  face: Material;
  /** The boards' cut sides, where they show another stuff than the faces. */
  rim?: Material;
  /** What covers the spine, where anything does: a wire leaves it open. */
  spine?: Material;
  /** The two creases at each hinge of the open book. */
  grooves?: [Material, Material];
  /** What shows in the channel between the open pages, where no sewn fold does. */
  channel?: Material;
  /** The picture of the strip of each leaf that is punched, as wide as the model says. */
  punch?: Texture;
  /** How far the spine's label stands off the spine: a tab stands out from the block. */
  stands?: number;
  /**
   * What goes round or through the book at every moment of its opening, posed by it and by
   * the channel between the pages.
   */
  ride?(shut: Shut): (k: number, gutter: number) => void;
  /** Where what covers the boards is turned over their edges: the creases at its corners. */
  turned?: Material;
  endpaper: Material;
  /** Head and foot bands, in turns of two stuffs. */
  heads?: [Material, Material];
  /** What the shut book carries. */
  dress?(shut: Shut): void;
  /**
   * What holds it shut, if anything does: put on the book, and undone before the cover swings,
   * then fastened again as it closes.
   */
  fasten?(shut: Shut): Fastening;
  /**
   * What is bound over each board besides its cover: outside before the endpaper is laid, and
   * inside after it, on what is turned over the board's edges.
   */
  bind?(board: Board): void;
  /** What binds the fold, open. */
  sew?(fold: Fold): void;
};

const placeOf = (vertices: number[], i: number) => new Vector2(vertices[3 * i], vertices[3 * i + 1]);
/** A board's picture coordinates on its edges as on its faces: each vertex's own place. */
const wrapped = {
  generateTopUV: (_: unknown, vertices: number[], ...corners: number[]) => corners.map((i) => placeOf(vertices, i)),
  generateSideWallUV: (_: unknown, vertices: number[], ...corners: number[]) => corners.map((i) => placeOf(vertices, i)),
};

/**
 * The same, going on outward as it turns round an edge, past the fore edge, the head, and the
 * foot, by the way round the board's side: a quarter round of `bevel`, `depth` straight across,
 * and a quarter round back, as `ExtrudeGeometry` cuts it from the outer face at -`bevel`.
 */
const wrappedRound = (bevel: number, depth: number) => ({
  generateTopUV: wrapped.generateTopUV,
  generateSideWallUV: (_: unknown, vertices: number[], ...corners: number[]) => {
    const [a, b] = corners;
    // Which way the edge runs tells which way out of the picture the side goes.
    const along = Math.abs(vertices[3 * a] - vertices[3 * b]) > Math.abs(vertices[3 * a + 1] - vertices[3 * b + 1]);
    return corners.map((i) => {
      const at = placeOf(vertices, i);
      const z = vertices[3 * i + 2];
      // The turn of the quarter round the vertex stands on, none where the side is straight.
      const turn = Math.asin(Math.min(1, Math.max(0, -z, z - depth) / bevel));
      const way = z < 0 ? bevel * (Math.PI / 2 - turn) : bevel * (Math.PI / 2 + turn) + Math.min(z, depth);
      // Less what the bevel has already pushed the vertex out.
      const more = way - bevel * Math.cos(turn);
      if (along) at.y += Math.sign(at.y) * more;
      else at.x += Math.sign(at.x) * more;
      return at;
    });
  },
});

/** Splits a geometry of two groups, as `ExtrudeGeometry` cuts one, into its faces and its sides. */
function split(geometry: BufferGeometry) {
  return geometry.groups.map(({ start, count }) => {
    const part = new BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const array = (attribute.array as Float32Array).slice(start * attribute.itemSize, (start + count) * attribute.itemSize);
      part.setAttribute(name, new BufferAttribute(array, attribute.itemSize));
    }
    return part;
  });
}

/** One book of a model, `depth` deep from the back board's face to the cover's, closed. */
export function codex(kit: BookKit, made: Stuffs, dress: Dress, description: ModelDescription, depth: number): BookBody {
  /**
   * In hand the book is near; on the shelf it is a few dozen pixels wide, one of many, and its
   * thread and leaves are cut coarser to the same look.
   */
  const fine = kit.lit;
  /** Half the channel between the pages of this book, closed. */
  const channel = (description.channel ?? BINDING.gutter) / PAGE_WIDTH;
  const punch = (description.punch ?? 0) / PAGE_WIDTH;
  /** The leaves of the closed book, between the two boards. */
  const block = Math.max(0.07, depth - 2 * BOARD);
  /** The cover's outer face, closed. */
  const face = BACK + BOARD + block + BOARD;
  const { gutterCard, edges, leaves, sheets, underBlock } = made;
  const { endpaper, bulge } = dress;
  // Its own, for its strength goes with this book's cover.
  const underCover = made.underCover();

  const owned: { dispose(): void }[] = [underCover.map!, underCover];
  const keep = <T extends { dispose(): void }>(thing: T) => {
    owned.push(thing);
    return thing;
  };

  const mesh = (into: Object3D, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, casts = false) => {
    const made = new Mesh(geometry, material);
    made.position.set(x, y, z);
    made.castShadow = casts && kit.lit;
    made.receiveShadow = kit.lit;
    into.add(made);
    return made;
  };

  const group = new Group();
  const back = new Group();
  const front = new Group();
  group.add(back, front);
  const leafAt = { left: new Object3D(), right: new Object3D() };
  back.add(leafAt.right);
  front.add(leafAt.left);

  // ——— What does not change with the channel between the pages ———

  const sides = [-1, 1] as const;
  const blockWalls = sides.map((side) => {
    const made = mesh(side > 0 ? back : front, keep(walls(side, fine, channel)), leaves, 0, 0, -SHALLOW);
    return made;
  });

  const spine = dress.spine ? spineCover(bulge) : null;
  if (spine) mesh(group, keep(spine.geometry), dress.spine!, 0, 0, 0, true).frustumCulled = false;

  // At each hinge of the open book, a groove.
  const grooves = new Group();
  group.add(grooves);
  for (const side of dress.grooves ? sides : []) {
    mesh(grooves, keep(new PlaneGeometry(0.0026, 2 * TOP - 0.01)), dress.grooves![0], side * 0.055, 0, DEPTH.endpaper + 0.002);
    mesh(grooves, keep(new PlaneGeometry(0.0016, 2 * TOP - 0.01)), dress.grooves![1], side * 0.0528, 0, DEPTH.endpaper + 0.0022);
  }

  // What the model carries, shut: on its spine and on its boards.
  const shutSpine = new Group();
  group.add(shutSpine);
  const shut = { back, front, spine: shutSpine, whole: group, face, block, fine, add: mesh, keep };
  dress.dress?.(shut);
  const undo = dress.fasten?.(shut);
  const ride = dress.ride?.(shut);
  // Each part of many small pieces is drawn at once.
  for (const part of [grooves, shutSpine]) gather(part).geometries.forEach(keep);

  // The labels, their pictures painted by the page.
  const labelled = (name: "spine" | "cover", into: Object3D, geometry: BufferGeometry, x: number, y: number, z: number) => {
    const slip = name === "spine" ? description.spine.slip : undefined;
    const [across, along] = slip ? [(1 - slip.across) / 2, (1 - slip.along) / 2] : [0, 0];
    // A label pressed into the hide takes the night as the hide does.
    const { material, sample } = made.label(description.pressed ? 1 : BY_NIGHT.label, slip && [across, along, 1 - across, 1 - along]);
    keep(sample.value);
    const own = mesh(into, geometry, keep(material), x, y, z);
    own.userData.label = name;
    own.visible = false;
    return { mesh: own, sample };
  };
  const spineLabel = labelled(
    "spine",
    group,
    keep(
      onSpine(
        face,
        bulge,
        0.5 - description.spine.share / 2,
        0.5 + description.spine.share / 2,
        description.spine.raised - description.spine.length / 2,
        description.spine.raised + description.spine.length / 2,
        dress.stands ?? 0.0035,
      ),
    ),
    0,
    0,
    0,
  );
  const coverPatch = keep(new PlaneGeometry(description.label.width, description.label.height));
  // Its picture's rows run from the head down, as the page painted them.
  const rows = coverPatch.getAttribute("uv");
  for (let i = 0; i < rows.count; i++) rows.setY(i, 1 - rows.getY(i));
  coverPatch.rotateY(Math.PI);
  const coverLabel = labelled("cover", front, coverPatch, -(channel + 0.5 + (description.label.aside ?? 0)), description.label.raised, BACK - 0.0012);

  // Headbands at the head and foot of the spine: silk wound close about a cord, in turns of
  // two colours.
  const wind = keep(
    new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(-0.0018, -0.007, -0.004),
        new Vector3(0, -0.0025, 0.003),
        new Vector3(0.0012, 0.0025, 0.003),
        new Vector3(0.0026, 0.007, -0.004),
      ]),
      12,
      0.0019,
      6,
    ),
  );
  const winding = (into: Object3D, end: -1 | 1, turn: number) => {
    const made = mesh(into, wind, dress.heads![turn % 4 < 2 ? 0 : 1], 0, end * (HALF + BLOCK * 0.62), 0, true);
    made.scale.y = end;
    return made;
  };
  // Closed, the cord lies across the block's depth and is seen from above: each turn goes over
  // it, standing on the leaves nearly as high as the boards' square and clear of the spine's
  // cap, which would hide a lower one, and the turns of each colour are one piece.
  const over = keep(
    new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(-0.011, -0.002, -0.0012),
        new Vector3(-0.0055, 0.016, -0.0004),
        new Vector3(0.0055, 0.016, 0.0004),
        new Vector3(0.011, -0.002, 0.0012),
      ]),
      fine ? 10 : 3,
      // On the shelf one fat turn stands for two.
      fine ? 0.0038 : 0.0056,
      fine ? 6 : 3,
    ),
  );
  const heads = new Group();
  group.add(heads);
  const turns: [BufferGeometry[], BufferGeometry[]] = [[], []];
  for (const end of dress.heads ? sides : []) {
    // Two turns of thread, then two of cloth.
    const [pitch, of] = fine ? [0.0062, 2] : [0.0124, 1];
    for (let k = 0, z = -SHALLOW + 0.006; z <= -SHALLOW + block - 0.006; z += pitch, k++) {
      turns[Math.floor(k / of) % 2].push(
        over
          .clone()
          .rotateX(end > 0 ? 0 : Math.PI)
          .translate(0.022, end * (HALF + BLOCK), z),
      );
    }
  }
  turns.forEach((pieces, colour) => {
    if (!pieces.length) return;
    mesh(heads, keep(mergeGeometries(pieces)), dress.heads![colour], 0, 0, 0, true);
    pieces.forEach((piece) => piece.dispose());
  });

  // ——— What the channel between the pages places ———

  let built: Object3D[] = [];
  /** What a shut book hides: its endpapers and the sheets of its open block. */
  let inside: Object3D[] = [];
  let geometries: BufferGeometry[] = [];
  let stacks: Mesh[][][] = [];
  const layers = sides.map((side) => {
    const made = new Group();
    (side > 0 ? back : front).add(made);
    return made;
  });
  const sewing = new Group();
  group.add(sewing);
  const under = new Group();
  group.add(under);
  let gutter = channel;
  let gutterBuilt = -1;

  const build = () => {
    built.forEach((part) => part.removeFromParent());
    geometries.forEach((geometry) => geometry.dispose());
    built = [];
    inside = [];
    geometries = [];
    const add = (into: Object3D, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, casts = false) => {
      if (!geometries.includes(geometry)) geometries.push(geometry);
      const made = mesh(into, geometry, material, x, y, z, casts);
      built.push(made);
      return made;
    };
    const reach = gutter + 1 + BLOCK + COVER;
    const turned = reach - TURN_IN;

    stacks = sides.map((side, at) => {
      const own = side > 0 ? back : front;
      const [x0, x1] = side > 0 ? [-0.002, reach] : [-reach, 0.002];
      // The board, covered, and the endpaper pasted over what is turned in.
      const { round, bevel, wander, wrap } = dress.cut;
      const board = new ExtrudeGeometry(cut(x0, -TOP, x1, TOP, round, wander, side > 0 ? 5 : 6, side > 0 ? "left" : "right"), {
        depth: BOARD - 2 * bevel,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: fine ? 4 : 2,
        curveSegments: fine ? 6 : 3,
        ...(wrap && { UVGenerator: wrap === "round" ? wrappedRound(bevel, BOARD - 2 * bevel) : wrapped }),
      });
      // Its outer face is at BACK, however soft its edges.
      const [faces, rims] = dress.rim ? split(board) : [board];
      add(own, faces, dress.boards, 0, 0, BACK + bevel, true);
      if (rims) add(own, rims, dress.rim!, 0, 0, BACK + bevel, true);
      if (side < 0) {
        // The face of the shut book, its light painted on it: a sheet of the same cloth.
        const face = new ShapeGeometry(cut(0, -TOP + 0.001, reach - 0.001, TOP - 0.001, round, wander * 0.75, 6, "left"));
        add(own, face.rotateY(Math.PI), dress.face, 0, 0, BACK - 0.0003);
      }
      const laid = (inside: boolean) =>
        dress.bind?.({ side, reach, inside, add: (geometry, material, z) => add(own, geometry, material, 0, 0, z) });
      laid(false);
      // All that is added from here lies inside the shut book.
      const outside = built.length;
      const [e0, e1] = side > 0 ? [-0.001, turned] : [-turned, 0.001];
      add(
        own,
        new ShapeGeometry(cut(e0, -TOP + TURN_IN, e1, TOP - TURN_IN, 0.006, 0.0022, side > 0 ? 9 : 10, side > 0 ? "left" : "right")),
        endpaper,
        0,
        0,
        DEPTH.endpaper,
      );
      // At each corner the turned cloth is folded over itself: a crease, and a hair of shade.
      for (const sy of dress.turned ? sides : []) {
        const fold = add(
          own,
          new PlaneGeometry(0.0014, TURN_IN * 1.25),
          dress.turned!,
          side * (reach - TURN_IN * 0.64),
          sy * (TOP - TURN_IN * 0.64),
          DEPTH.endpaper + 0.0006,
        );
        fold.rotation.z = -side * sy * (Math.PI / 4);
      }
      laid(true);
      // Where the block lies on the endpaper it keeps the light from it.
      add(
        own,
        new PlaneGeometry((1 + BLOCK + gutter) / 0.82, (HEIGHT + 2 * BLOCK) / 0.82),
        underBlock,
        side * ((1 + BLOCK + gutter) / 2) + 0.005,
        -0.008,
        DEPTH.endpaper + 0.0008,
      );
      // The page block: a few sheets under each page, each a little wider than the one above.
      const stack = Array.from({ length: LAYERS }, (_, layer) => {
        const out = (BLOCK * (layer + 1)) / LAYERS;
        // Punched leaves stop where their strip begins.
        const inner = punch ? gutter - punch : gutter * 0.25;
        const outer = gutter + 1 + out;
        const [a, b] = side > 0 ? [inner, outer] : [-outer, -inner];
        const z = -DEPTH.layer * (layer + 1) + 0.001;
        const seed = 40 + layer * 3 + side;
        const rim = add(
          layers[at],
          new ShapeGeometry(cut(a - 0.0018, -HALF - out - 0.0022, b + 0.0018, HALF + out + 0.0018, 0.006, 0.0009, seed)),
          edges,
          0,
          0,
          z - 0.0009,
        );
        const sheet = add(layers[at], new ShapeGeometry(cut(a, -HALF - out, b, HALF + out, 0.005, 0.0009, seed)), sheets[layer], 0, 0, z, true);
        return [sheet, rim];
      });
      inside.push(...built.slice(outside));
      return stack;
    });

    // The book's shade on the table. The light is from the upper left, so it lies lower right.
    add(under, new PlaneGeometry((2 * reach) / 0.86, (2 * TOP) / 0.86), underCover, 0.014, -0.02, -0.055);
    add(sewing, new PlaneGeometry(2 * gutter + 0.008, HEIGHT - 0.002), dress.channel ?? gutterCard, 0, 0, DEPTH.gutter);

    // Open, the cord of the head bands lies across the channel.
    const span = gutter + 0.03;
    for (const end of dress.heads ? sides : []) {
      for (let k = 0, x = -span; x <= span; x += 0.0035, k++) {
        const turn = winding(sewing, end, k);
        turn.position.x = x;
        turn.position.z = -0.006;
        built.push(turn);
      }
    }

    dress.sew?.({ gutter, fine, add: (geometry, material, x, y, z, casts) => add(sewing, geometry, material, x, y, z, casts) });
    // Some hundred and twenty pieces, drawn as a few.
    const sewn = gather(sewing);
    built.push(...sewn.meshes);
    geometries.push(...sewn.geometries);
  };

  // ——— The movement ———

  let opened = 1;
  let under_ = 0.5;
  /** Whether the spine has its label's picture. */
  let named = false;

  const pose = () => {
    // A fastened book is undone before its cover moves, inside the same movement.
    const k = undo ? clamp01((opened - FASTENING.free) / (1 - FASTENING.free)) : opened;
    undo?.(clamp01(opened / FASTENING.undone));
    const thinned = smooth(0.25, 0.95, k);
    const underCoverLeaves = Math.min(block - 0.03, Math.max(0.03, block * under_));
    const deep = mix(block - underCoverLeaves, SHALLOW, thinned);
    const lifted = mix(underCoverLeaves, SHALLOW, thinned);

    blockWalls[1].scale.z = deep;
    blockWalls[0].scale.z = lifted;
    layers[1].position.z = leafAt.right.position.z = deep - SHALLOW;
    layers[0].position.z = leafAt.left.position.z = lifted - SHALLOW;

    // The front swings about the spine's middle, from over the block to flat beside it.
    const turn = Math.PI * (1 - k);
    const hinge = (deep + lifted - 2 * SHALLOW) / 2;
    front.position.set(-hinge * Math.sin(turn), 0, hinge - hinge * Math.cos(turn));
    front.rotation.y = turn;

    const flat = smooth(0, 0.7, k);
    spine?.shape(mix(face, DEPTH.cover, flat), flat);
    ride?.(k, gutter);

    // A shut book hides what is inside it.
    for (const part of built) part.visible = k > 0.02 || inside.indexOf(part) < 0;
    // Under a cover that has swung past, the leaves of the open book are all there is.
    for (const wall of blockWalls) wall.visible = k < 0.97;
    heads.visible = k < 0.6;
    shutSpine.visible = k < 0.1;
    spineLabel.mesh.visible = k < 0.1 && named;
    grooves.visible = k > 0.92;
    sewing.visible = k >= 0.6;
    under.visible = underCover.opacity > 0;
  };

  build();
  gutterBuilt = gutter;
  underCover.opacity = 0;
  pose();

  const out = Math.max(0.004 + bulge, dress.stands ?? 0);
  return {
    group,
    spineAt: -out,
    middle: (BACK + face) / 2,
    wide: channel + 1 + BLOCK + COVER + out,
    punch: dress.punch ? { width: punch, picture: dress.punch } : undefined,
    leaves: leafAt,
    open(k, read) {
      opened = k;
      under_ = read;
      pose();
    },
    shape(next, read) {
      gutter = next;
      if (Math.abs(gutter - gutterBuilt) > 1e-6) {
        build();
        gutterBuilt = gutter;
      }
      // The block moves from the right hand to the left as the book is read.
      stacks.forEach((side, at) => {
        const thick = 1 + Math.round((LAYERS - 1) * (at === 0 ? read : 1 - read));
        side.forEach((parts, layer) => parts.forEach((part) => (part.visible = layer < thick)));
      });
      pose();
    },
    labels(spineMap, coverMap) {
      for (const [label, map] of [
        [spineLabel, spineMap],
        [coverLabel, coverMap],
      ] as const) {
        if (map) label.sample.value = map;
        label.mesh.visible = !!map;
      }
      named = !!spineMap;
      pose();
    },
    grounded(amount) {
      underCover.opacity = 0.34 * amount;
      under.visible = amount > 0;
    },
    dispose() {
      geometries.forEach((geometry) => geometry.dispose());
      owned.forEach((thing) => thing.dispose());
    },
  };
}
