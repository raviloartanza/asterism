/**
 * The open book (DESIGN.md, Art Direction): two boards in the closed book's leather turned in
 * over their edges, ivory endpapers, a block of leaves under each page, sewn through the fold.
 *
 * Book space: one unit a page's width, the spine along x = 0, the head up (+y), and the pages
 * that lie open at z = 0.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
  ShapeGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Node,
  type Texture,
} from "three/webgpu";
import { float, positionGeometry, smoothstep, uniform, uv } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BINDING } from "@/book/open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import { leather, type Skin } from "./leather";
import { card } from "./materials";
import { gilt as giltEdge } from "./metals";
import { contactPicture, cut, gutterPicture, seeded, sheetPicture, type Colour } from "./textures";
import { BOOK } from "./view";

export const HEIGHT = PAGE_HEIGHT / PAGE_WIDTH;
const HALF = HEIGHT / 2;
const BLOCK = BINDING.block / PAGE_WIDTH;
const COVER = BINDING.cover / PAGE_WIDTH;
/** From the spine's middle of height to the head of the boards. */
const TOP = HALF + BLOCK + COVER;
/** The boards' fore edge, with the channel the pages usually keep. */
const REACH = BINDING.gutter / PAGE_WIDTH + 1 + BLOCK + COVER;
/** The far face of the boards, and their thickness. */
const BACK = -0.065;
const BOARD = 0.04;
/** How round a board's corners are, and how soft its edges: the hide is supple. */
const CORNER = 0.034;
const BEVEL = 0.015;
/** Where each thing lies under the open pages. */
const DEPTH = { gutter: -0.0022, layer: 0.0052, endpaper: -0.0245 };
/** How far the endpaper stops short of the boards' edge: what is turned over it shows. */
const TURN_IN = 0.019;
const LAYERS = 4;
const SIDES = [-1, 1] as const;

/**
 * What a piece of the binding moves with while the cover swings (movement.ts): the board of a
 * side, the leaves that lie on it, or the seam between them.
 */
const PARTS = ["rightBoard", "leftBoard", "rightLeaves", "leftLeaves", "seam"] as const;
export type Part = (typeof PARTS)[number];

/**
 * Where a point of an endpaper lies on its picture: from its left edge to its right, and from
 * its foot to its head, `side` -1 the left hand's and 1 the right's, in boards `reach` broad.
 */
function endpaperUv(x: number, y: number, side: -1 | 1, reach: number, out = new Vector2()) {
  const [lo, hi] = side < 0 ? [TURN_IN - reach, 0.001] : [-0.001, reach - TURN_IN];
  return out.set((x - lo) / (hi - lo), (y + TOP - TURN_IN) / (2 * (TOP - TURN_IN)));
}

/** The broadest a pair of boards reaches from the spine, for a channel `gutter` broad. */
const reachOf = (gutter: number) => gutter + 1 + BLOCK + COVER;

/**
 * How large a board is as it lies, leather and all, and by how much it is drawn smaller on each
 * side to hide within the shut book: by its bevel, which stands out past it, by the squares,
 * within which the shut book's gilt edges stand, and a hair over for the eye's slant. `side`
 * -1 the left hand's and 1 the right's.
 */
export function boardBox(gutter: number, side: -1 | 1) {
  const reach = reachOf(gutter);
  return {
    x: (side * (reach - 0.002)) / 2,
    width: reach + 0.002 + 2 * BEVEL,
    height: 2 * (TOP + BEVEL),
    inset: BEVEL + BOOK.squares + 0.004,
  };
}

const placeOf = (vertices: number[], i: number) => new Vector2(vertices[3 * i], vertices[3 * i + 1]);

/**
 * A board's picture going on outward as it turns round an edge, past the fore edge, the head,
 * and the foot, by the way round the board's side, as `ExtrudeGeometry` cuts it.
 */
const wrapped = (depth: number) => ({
  generateTopUV: (_: unknown, vertices: number[], ...corners: number[]) => corners.map((i) => placeOf(vertices, i)),
  generateSideWallUV: (_: unknown, vertices: number[], ...corners: number[]) => {
    const [a, b] = corners;
    // Which way the edge runs tells which way out of the picture the side goes.
    const along = Math.abs(vertices[3 * a] - vertices[3 * b]) > Math.abs(vertices[3 * a + 1] - vertices[3 * b + 1]);
    return corners.map((i) => {
      const at = placeOf(vertices, i);
      const z = vertices[3 * i + 2];
      // The turn of the quarter round the vertex stands on, none where the side is straight.
      const turn = Math.asin(Math.min(1, Math.max(0, -z, z - depth) / BEVEL));
      const way = z < 0 ? BEVEL * (Math.PI / 2 - turn) : BEVEL * (Math.PI / 2 + turn) + Math.min(z, depth);
      // Less what the bevel has already pushed the vertex out.
      const more = way - BEVEL * Math.cos(turn);
      if (along) at.y += Math.sign(at.y) * more;
      else at.x += Math.sign(at.x) * more;
      return at;
    });
  },
});

/** Takes the corners of each face the other way round: a mirrored piece is inside out. */
function reverse(geometry: BufferGeometry) {
  for (const { array, itemSize, count } of Object.values(geometry.attributes)) {
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < itemSize; k++) {
        const [b, c] = [(i + 1) * itemSize + k, (i + 2) * itemSize + k];
        [array[b], array[c]] = [array[c], array[b]];
      }
    }
  }
}

export type Binding = {
  group: Group;
  /** Where the open pages hang. */
  leaves: { left: Object3D; right: Object3D };
  /** What it is taken apart into: each lies where the book has it until it is placed. */
  parts: Record<Part, Group>;
  /** Takes it apart for a movement of the cover, or puts it together again. */
  apart(taken: boolean): void;
  /**
   * While the shut spine stands before the right hand: how far from the spine its paper starts
   * to show, 0 as the book lies open. `past` is the mask that cuts it off there, of a place `x`
   * across the open book.
   */
  margin: { value: number };
  past(x: Node<"float">): Node<"bool">;
  /** How much of the light from between the pages lies on the endpapers, 0 to 1. */
  glow: { value: number };
  /**
   * Half the channel between the pages, how far through the book, 0 to 1, and whether one page
   * fills the view.
   */
  shape(gutter: number, read: number, single: boolean): void;
  /** The star chart the endpapers are printed with. */
  print(chart: Texture): void;
  /** How much of the book's shade on the table shows, 0 to 1. */
  shade(strength: number): void;
  /** The leather's dye changed with the sky (leather.ts). */
  theme(): void;
  dispose(): void;
};

export function openBinding(colour: Colour, fibre: Texture, skin: Skin): Binding {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(thing: T) => {
    owned.push(thing);
    return thing;
  };
  const stuff = (options: Parameters<typeof card>[0]) => own(card(options));
  const tint = (name: string, times = 1) => colour(name).clone().multiplyScalar(times);

  // ——— What it is made of ———

  // The very leather of the closed book, told the open boards' own edges.
  const boards = own(leather(colour, skin, { fore: REACH, half: TOP }));
  const crease = stuff({ colour: new Color() });
  const lip = stuff({ colour: new Color() });
  /** The fold at a corner and the worn lip of a board, of the dye in force. */
  const dyed = () => {
    crease.color.copy(skin.dye.dye.value).multiplyScalar(0.45);
    // Where a hand has worn it the dye is gone and the hide shows paler.
    lip.color.copy(skin.dye.dye.value).lerp(colour("silver"), 0.12);
  };
  dyed();
  // Shape geometry takes its coordinates for its picture's, so the fibre is tiled by them.
  const fibres = own(fibre.clone());
  fibres.repeat.set(2.4, 2.4);
  fibres.needsUpdate = true;
  // The endpapers' coordinates run once over each (the chart is printed on them), so the
  // fibre on them is tiled to the same fineness.
  const laid = own(fibre.clone());
  laid.repeat.set(2.5, 3.3);
  laid.needsUpdate = true;
  const endMap = own(sheetPicture(colour, "ivory", 47));
  endMap.repeat.set(2.5, 3.3);
  const endpaper = stuff({ map: endMap, normals: laid, relief: 0.55 });
  // What lies on the right is deeper than the face of the shut book and nearer the eye than
  // its spine: the edge of its paper would show left of that spine.
  const margin = uniform(0);
  // The cut reaches a little past the spine as well, where the torn outlines of the right
  // hand's paper run; it is nothing at all as the book lies open.
  const past = (x: Node<"float">) => x.lessThan(margin.mul(-0.2)).or(x.greaterThan(margin)) as unknown as Node<"bool">;
  const glow = uniform(0);
  // Warm light from between the pages, strongest toward them.
  const warm = colour("gold").clone().lerp(colour("white"), 0.45);
  endpaper.emissiveNode = uniform(new Color(warm)).mul(glow).mul(smoothstep(0.1, 1, uv().x).mul(0.5).add(float(0.08)));
  const sheets = Array.from({ length: LAYERS }, (_, layer) =>
    stuff({ colour: tint("white", 0.985 - layer * 0.035), normals: fibres, relief: 0.35 }),
  );
  // The leaves are gilt: a hair of gold shows where one lies beyond the next.
  const gilt = own(giltEdge(colour, skin.mottle));
  // By where each piece lies in the book, not where it has been carried: nothing of the left
  // hand's is cut as it swings over.
  for (const material of [endpaper, gilt, ...sheets]) material.maskNode = past(positionGeometry.x);
  const fold = stuff({ map: own(gutterPicture(colour)), normals: fibres, relief: 0.25 });
  const thread = stuff({ colour: tint("ivory", 0.8).lerp(colour("ochre"), 0.3), roughness: 0.55 });
  const hollow = stuff({ colour: tint("black"), roughness: 1 });
  const silks = [stuff({ colour: tint("rubric"), roughness: 0.4 }), stuff({ colour: tint("ivory", 0.9), roughness: 0.4 })];
  const shade = (spread: number, opacity: number) =>
    own(new MeshBasicNodeMaterial({ map: own(contactPicture(colour, spread)), transparent: true, depthWrite: false, opacity }));
  const underBlock = shade(0.09, 0.42);
  const underBook = shade(0.07, 0.34);
  const underShade = underBook.opacity;

  // Head bands: silk wound close about a cord, in turns of two colours.
  const wind = own(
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
  // Sewn through the fold with waxed thread: long stitches, each a little askew.
  const LENGTH = 0.13;
  const stitch = own(
    new TubeGeometry(
      new CatmullRomCurve3(
        Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          const rise = Math.sin(Math.PI * t);
          return new Vector3(rise * 0.0022, (t - 0.5) * LENGTH, Math.min(1, rise * 4) * 0.0026 - 0.0016);
        }),
      ),
      24,
      0.0023,
      6,
    ),
  );
  const hole = own(new CircleGeometry(0.0044, 12));

  // ——— What the channel between the pages places ———

  const group = new Group();
  const leaves = { left: new Object3D(), right: new Object3D() };
  const parts = Object.fromEntries(PARTS.map((name) => [name, new Group()])) as Record<Part, Group>;
  for (const part of Object.values(parts)) {
    part.matrixAutoUpdate = false;
    group.add(part);
  }
  parts.leftLeaves.add(leaves.left);
  parts.rightLeaves.add(leaves.right);

  /**
   * Pieces of one material, drawn at once as the book lies open. While it is apart, each part's
   * share of them is drawn by itself, from the same corners.
   */
  const drawn = (casts: boolean) => {
    const pieces = new Map<Material, Record<Part, BufferGeometry[]>>();
    const meshes: { whole: Mesh; shares: Mesh[] }[] = [];
    const add = (geometry: BufferGeometry, material: Material, into: Group) => {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      into.add(mesh);
      return mesh;
    };
    return {
      meshes,
      /** A piece, placed; it is taken in and let go of. */
      put(source: BufferGeometry, material: Material, part: Part, x = 0, y = 0, z = 0, turned = 0) {
        const piece = source.index ? source.toNonIndexed() : source;
        if (piece !== source) source.dispose();
        piece.rotateZ(turned).translate(x, y, z);
        let of = pieces.get(material);
        if (!of) pieces.set(material, (of = { rightBoard: [], leftBoard: [], rightLeaves: [], leftLeaves: [], seam: [] }));
        of[part].push(piece);
      },
      /** Makes the meshes of what was put. */
      make() {
        for (const [material, of] of pieces) {
          const all = PARTS.flatMap((part) => of[part]);
          const whole = add(mergeGeometries(all), material, group);
          let start = 0;
          const shares = PARTS.flatMap((part) => {
            const count = of[part].reduce((sum, piece) => sum + piece.getAttribute("position").count, 0);
            if (!count) return [];
            const share = new BufferGeometry();
            for (const [name, attribute] of Object.entries(whole.geometry.attributes)) share.setAttribute(name, attribute);
            share.setDrawRange(start, count);
            start += count;
            const mesh = add(share, material, parts[part]);
            // Its bounds would be those of the whole, which lies elsewhere.
            mesh.frustumCulled = false;
            return [mesh];
          });
          all.forEach((piece) => piece.dispose());
          meshes.push({ whole, shares });
        }
        pieces.clear();
      },
      clear() {
        for (const { whole, shares } of meshes) {
          for (const mesh of [whole, ...shares]) {
            mesh.removeFromParent();
            mesh.geometry.dispose();
          }
        }
        meshes.length = 0;
      },
    };
  };
  const still = drawn(false);
  const boarded = drawn(true);
  /** The sheets of the two blocks: how many lie on each side changes as the book is read. */
  const blocks = drawn(false);
  let builtFor = -1;
  let thick: [number, number] = [0, 0];
  let taken = false;

  const show = () => {
    for (const { whole, shares } of [...still.meshes, ...boarded.meshes, ...blocks.meshes]) {
      whole.visible = !taken;
      for (const mesh of shares) mesh.visible = taken;
    }
  };

  const build = (gutter: number) => {
    still.clear();
    boarded.clear();
    const reach = reachOf(gutter);
    const turned = reach - TURN_IN;
    const depth = BOARD - 2 * BEVEL;

    for (const side of SIDES) {
      const [x0, x1] = side > 0 ? [-0.002, reach] : [-reach, 0.002];
      const spineSide = side > 0 ? "left" : "right";
      const of: Part = side > 0 ? "rightBoard" : "leftBoard";
      // The board, covered, its outer face at BACK however soft its edges.
      const board = new ExtrudeGeometry(cut(x0, -TOP, x1, TOP, CORNER, 0.0022, side > 0 ? 5 : 6, spineSide), {
        depth,
        bevelEnabled: true,
        bevelThickness: BEVEL,
        bevelSize: BEVEL,
        bevelSegments: 4,
        curveSegments: 6,
        UVGenerator: wrapped(depth),
      });
      boarded.put(board, boards, of, 0, 0, BACK + BEVEL);
      // The line pressed round on what is turned in over the edges.
      for (const [material, shift] of [
        [crease, 0],
        [lip, 0.0034],
      ] as const) {
        const off = TURN_IN / 2 + shift;
        const z = DEPTH.endpaper - 0.0001;
        for (const end of SIDES) still.put(new PlaneGeometry(reach - 0.02, 0.0028), material, of, (side * reach) / 2, end * (TOP - off), z);
        still.put(new PlaneGeometry(0.0028, 2 * TOP - 0.02), material, of, side * (reach - off), 0, z);
      }
      const [e0, e1] = side > 0 ? [-0.001, turned] : [-turned, 0.001];
      const paper = new ShapeGeometry(cut(e0, -TOP + TURN_IN, e1, TOP - TURN_IN, 0.006, 0.0022, side > 0 ? 9 : 10, spineSide));
      const place = paper.getAttribute("position");
      const laidOn = paper.getAttribute("uv");
      const spot = new Vector2();
      for (let i = 0; i < place.count; i++) {
        endpaperUv(place.getX(i), place.getY(i), side, reach, spot);
        laidOn.setXY(i, spot.x, spot.y);
      }
      still.put(paper, endpaper, of, 0, 0, DEPTH.endpaper);
      // At each corner the turned leather is folded over itself: a crease.
      for (const end of SIDES) {
        still.put(
          new PlaneGeometry(0.0014, TURN_IN * 1.25),
          crease,
          of,
          side * (reach - TURN_IN * 0.64),
          end * (TOP - TURN_IN * 0.64),
          DEPTH.endpaper + 0.0006,
          -side * end * (Math.PI / 4),
        );
      }
    }

    // The flat of the spine between the boards.
    const spine = new PlaneGeometry(0.116, 2 * (TOP - 0.003));
    const at = spine.getAttribute("position");
    const uvs = spine.getAttribute("uv");
    for (let i = 0; i < at.count; i++) uvs.setXY(i, (at.getX(i) + 0.058) * (0.42 / 0.116), at.getY(i));
    // Under the endpapers: where nothing lies on one, its print runs to the fold.
    boarded.put(spine, boards, "seam", 0, 0, DEPTH.endpaper - 0.0006);
    // Over it, the left endpaper's print once more, to the fold: while the cover is still coming
    // down, what its board has not yet reached is the paper that will lie there, not leather.
    const joint = new PlaneGeometry(0.06, 2 * (TOP - TURN_IN)).translate(-0.029, 0, 0);
    const spots = joint.getAttribute("position");
    const printOn = joint.getAttribute("uv");
    const onto = new Vector2();
    for (let i = 0; i < spots.count; i++) {
      endpaperUv(spots.getX(i), spots.getY(i), -1, reach, onto);
      printOn.setXY(i, onto.x, onto.y);
    }
    still.put(joint, endpaper, "seam", 0, 0, DEPTH.endpaper - 0.0003);
    // The book's shade on the table. The light is from the upper left, so it lies lower right.
    still.put(new PlaneGeometry((2 * reach) / 0.86, (2 * TOP) / 0.86), underBook, "rightBoard", 0.014, -0.02, -0.055);
    still.put(new PlaneGeometry(2 * gutter + 0.008, HEIGHT - 0.002), fold, "seam", 0, 0, DEPTH.gutter);

    // The cord of the head bands lies across the channel.
    const span = gutter + 0.03;
    for (const end of SIDES) {
      for (let k = 0, x = -span; x <= span; x += 0.0035, k++) {
        sew(wind, silks[k % 4 < 2 ? 0 : 1], x, end * (HALF + BLOCK * 0.62), -0.006, { flipY: end });
      }
    }
    const random = seeded(71);
    for (let k = 0; k < 6; k++) {
      const y = -HALF + 0.15 + (k * (HEIGHT - 0.3)) / 5 + (random() - 0.5) * 0.012;
      const lean = (random() - 0.5) * 0.07;
      sew(stitch, thread, 0, y, 0.0002, { flipX: random() < 0.5 ? -1 : 1, lean });
      for (const end of SIDES) sew(hole, hollow, (-lean * end * LENGTH) / 2, y + end * (LENGTH / 2 + 0.002), DEPTH.gutter + 0.0003);
    }
    still.make();
    boarded.make();
  };

  /** A copy of `source`, mirrored or leaning, sewn into the fold. */
  const sew = (
    source: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
    { flipX = 1, flipY = 1, lean = 0 } = {},
  ) => {
    const piece = source.index ? source.toNonIndexed() : source.clone();
    piece.scale(flipX, flipY, 1);
    if (flipX * flipY < 0) reverse(piece);
    still.put(piece, material, "seam", x, y, z, lean);
  };

  /** The page blocks: a few sheets under each page, each a little wider than the one above. */
  const stack = (gutter: number) => {
    blocks.clear();
    for (const side of SIDES) {
      const layers = thick[side < 0 ? 0 : 1];
      // Where a block lies on the endpaper it keeps the light from it; it stays with the board.
      if (layers) {
        blocks.put(
          new PlaneGeometry((1 + BLOCK + gutter) / 0.82, (HEIGHT + 2 * BLOCK) / 0.82),
          underBlock,
          side > 0 ? "rightBoard" : "leftBoard",
          side * ((1 + BLOCK + gutter) / 2) + 0.005,
          -0.008,
          DEPTH.endpaper + 0.0008,
        );
      }
      for (let layer = 0; layer < layers; layer++) {
        const out = (BLOCK * (layer + 1)) / LAYERS;
        const [inner, outer] = [gutter * 0.25, gutter + 1 + out];
        const [a, b] = side > 0 ? [inner, outer] : [-outer, -inner];
        const z = -DEPTH.layer * (layer + 1) + 0.001;
        const seed = 40 + layer * 3 + side;
        const rim = new ShapeGeometry(cut(a - 0.0018, -HALF - out - 0.0022, b + 0.0018, HALF + out + 0.0018, 0.006, 0.0009, seed));
        const of: Part = side > 0 ? "rightLeaves" : "leftLeaves";
        blocks.put(rim, gilt, of, 0, 0, z - 0.0009);
        const leaf = new ShapeGeometry(cut(a, -HALF - out, b, HALF + out, 0.005, 0.0009, seed));
        blocks.put(leaf, sheets[layer], of, 0, 0, z);
      }
    }
    blocks.make();
  };

  return {
    group,
    leaves,
    parts,
    margin,
    past,
    apart(next) {
      taken = next;
      show();
      if (taken) return;
      for (const part of Object.values(parts)) {
        part.matrix.identity();
        part.matrixWorldNeedsUpdate = true;
      }
    },
    glow,
    shape(gutter, read, single) {
      // The block moves from the right hand to the left as the book is read. Where one page
      // fills the view and it is the first, nothing lies before it: the cover's inside is bare.
      const left = single && read === 0 ? 0 : 1 + Math.round((LAYERS - 1) * read);
      const next: [number, number] = [left, 1 + Math.round((LAYERS - 1) * (1 - read))];
      const wider = Math.abs(gutter - builtFor) > 1e-6;
      if (!wider && next[0] === thick[0] && next[1] === thick[1]) return;
      if (wider) build(gutter);
      thick = next;
      stack(gutter);
      builtFor = gutter;
      show();
    },
    print(chart) {
      endpaper.map = chart;
    },
    shade(strength) {
      underBook.opacity = underShade * strength;
    },
    theme: dyed,
    dispose() {
      still.clear();
      boarded.clear();
      blocks.clear();
      owned.forEach((thing) => thing.dispose());
    },
  };
}
