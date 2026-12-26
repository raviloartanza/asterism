/**
 * The open book (DESIGN.md, Art Direction): two boards in midnight leather turned in over their
 * edges, ivory endpapers, a block of leaves under each page, sewn through the fold.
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
  type Texture,
} from "three/webgpu";
import { float, smoothstep, uniform, uv } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BINDING } from "@/book/open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import { leather, type Skin } from "./leather";
import { card } from "./materials";
import { gilt as giltEdge } from "./metals";
import { contactPicture, cut, gutterPicture, seeded, sheetPicture, type Colour } from "./textures";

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
 * What of the binding shows: 0, the right hand side alone, which lies ready under the shut
 * cover; 1, the left and the spine besides, once the cover has landed; 2, the right board too,
 * once the closed book's own back board has come to lie where it does, and the whole at rest.
 */
export type Stage = 0 | 1 | 2;

/**
 * Where a point of an endpaper lies on its picture: from its left edge to its right, and from
 * its foot to its head, `side` -1 the left hand's and 1 the right's, in boards `reach` broad.
 */
export function endpaperUv(x: number, y: number, side: -1 | 1, reach: number, out = new Vector2()) {
  const [lo, hi] = side < 0 ? [TURN_IN - reach, 0.001] : [-0.001, reach - TURN_IN];
  return out.set((x - lo) / (hi - lo), (y + TOP - TURN_IN) / (2 * (TOP - TURN_IN)));
}

/** The broadest a pair of boards reaches from the spine, for a channel `gutter` broad. */
export const reachOf = (gutter: number) => gutter + 1 + BLOCK + COVER;
export const TURNED_IN = TURN_IN;
export const BOARD_TOP = TOP;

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
  /** The endpapers' own material: the leaf of the shut cover's inside is made of it too. */
  endpaper: Material;
  /** How much of the light from between the pages lies on the endpapers, 0 to 1. */
  glow: { value: number };
  /** Half the channel between the pages, and how far through the book, 0 to 1. */
  shape(gutter: number, read: number): void;
  /** The star chart the endpapers are printed with. */
  print(chart: Texture): void;
  stage(to: Stage): void;
  /** How much of the book's shade on the table shows, 0 to 1. */
  shade(strength: number): void;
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

  const dyed = tint("leather");
  // Where a hand has worn it the dye is gone and the hide shows paler.
  const worn = dyed.clone().lerp(colour("silver"), 0.2);
  // The very leather of the closed book, told the open boards' own edges.
  const boards = own(leather(colour, skin, { fore: REACH, half: TOP }));
  const crease = stuff({ colour: dyed.clone().multiplyScalar(0.45) });
  const lip = stuff({ colour: dyed.clone().lerp(worn, 0.6) });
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
  const glow = uniform(0);
  // Warm light from between the pages, strongest toward them.
  const warm = colour("gold").clone().lerp(colour("white"), 0.45);
  endpaper.emissiveNode = uniform(new Color(warm)).mul(glow).mul(smoothstep(0.1, 1, uv().x).mul(0.5).add(float(0.08)));
  const sheets = Array.from({ length: LAYERS }, (_, layer) =>
    stuff({ colour: tint("white", 0.985 - layer * 0.035), normals: fibres, relief: 0.35 }),
  );
  // The leaves are gilt: a hair of gold shows where one lies beyond the next.
  const gilt = own(giltEdge(colour, skin.mottle));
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
  group.add(leaves.left, leaves.right);

  /**
   * Pieces of one material, drawn at once: those of each stage in turn, so that the first so
   * many of its corners are what shows at a stage.
   */
  const drawn = (casts: boolean) => {
    const pieces = new Map<Material, BufferGeometry[][]>();
    const meshes: { mesh: Mesh; counts: number[] }[] = [];
    return {
      meshes,
      /** A piece, placed; it is taken in and let go of. */
      put(source: BufferGeometry, material: Material, x = 0, y = 0, z = 0, at: Stage = 0, turned = 0) {
        const piece = source.index ? source.toNonIndexed() : source;
        if (piece !== source) source.dispose();
        piece.rotateZ(turned).translate(x, y, z);
        let of = pieces.get(material);
        if (!of) pieces.set(material, (of = [[], [], []]));
        of[at].push(piece);
      },
      /** Makes the meshes of what was put. */
      make() {
        for (const [material, stages] of pieces) {
          const all = stages.flat();
          const corners = stages.map((list) => list.reduce((sum, piece) => sum + piece.getAttribute("position").count, 0));
          const mesh = new Mesh(mergeGeometries(all), material);
          all.forEach((piece) => piece.dispose());
          mesh.castShadow = casts;
          mesh.receiveShadow = true;
          group.add(mesh);
          meshes.push({ mesh, counts: [corners[0], corners[0] + corners[1], corners[0] + corners[1] + corners[2]] });
        }
        pieces.clear();
      },
      clear() {
        for (const { mesh } of meshes) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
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
  let showing: Stage = 2;

  const show = () => {
    for (const { mesh, counts } of [...still.meshes, ...boarded.meshes, ...blocks.meshes]) {
      mesh.geometry.setDrawRange(0, counts[showing]);
      mesh.visible = counts[showing] > 0;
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
      /** When this side's things come to be seen, and its board. */
      const at: Stage = side > 0 ? 0 : 1;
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
      boarded.put(board, boards, 0, 0, BACK + BEVEL, side > 0 ? 2 : 1);
      // The line pressed round on what is turned in over the edges.
      for (const [material, shift] of [
        [crease, 0],
        [lip, 0.0034],
      ] as const) {
        const off = TURN_IN / 2 + shift;
        const z = DEPTH.endpaper - 0.0001;
        for (const end of SIDES) still.put(new PlaneGeometry(reach - 0.02, 0.0028), material, (side * reach) / 2, end * (TOP - off), z, at);
        still.put(new PlaneGeometry(0.0028, 2 * TOP - 0.02), material, side * (reach - off), 0, z, at);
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
      still.put(paper, endpaper, 0, 0, DEPTH.endpaper, at);
      // At each corner the turned leather is folded over itself: a crease.
      for (const end of SIDES) {
        still.put(
          new PlaneGeometry(0.0014, TURN_IN * 1.25),
          crease,
          side * (reach - TURN_IN * 0.64),
          end * (TOP - TURN_IN * 0.64),
          DEPTH.endpaper + 0.0006,
          at,
          -side * end * (Math.PI / 4),
        );
      }
      // Where the block lies on the endpaper it keeps the light from it.
      still.put(
        new PlaneGeometry((1 + BLOCK + gutter) / 0.82, (HEIGHT + 2 * BLOCK) / 0.82),
        underBlock,
        side * ((1 + BLOCK + gutter) / 2) + 0.005,
        -0.008,
        DEPTH.endpaper + 0.0008,
        at,
      );
      // At the hinge, a groove.
      still.put(new PlaneGeometry(0.0026, 2 * TOP - 0.01), crease, side * 0.055, 0, DEPTH.endpaper + 0.002, at);
      still.put(new PlaneGeometry(0.0016, 2 * TOP - 0.01), lip, side * 0.0528, 0, DEPTH.endpaper + 0.0022, at);
    }

    // The flat of the spine between the boards.
    const spine = new PlaneGeometry(0.116, 2 * (TOP - 0.003));
    const at = spine.getAttribute("position");
    const uvs = spine.getAttribute("uv");
    for (let i = 0; i < at.count; i++) uvs.setXY(i, (at.getX(i) + 0.058) * (0.42 / 0.116), at.getY(i));
    boarded.put(spine, boards, 0, 0, DEPTH.endpaper + 0.0016, 1);
    // The book's shade on the table. The light is from the upper left, so it lies lower right.
    still.put(new PlaneGeometry((2 * reach) / 0.86, (2 * TOP) / 0.86), underBook, 0.014, -0.02, -0.055, 0);
    still.put(new PlaneGeometry(2 * gutter + 0.008, HEIGHT - 0.002), fold, 0, 0, DEPTH.gutter, 1);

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
  const sew = (source: BufferGeometry, material: Material, x: number, y: number, z: number, { flipX = 1, flipY = 1, lean = 0 } = {}) => {
    const piece = source.index ? source.toNonIndexed() : source.clone();
    piece.scale(flipX, flipY, 1);
    if (flipX * flipY < 0) reverse(piece);
    still.put(piece, material, x, y, z, 1, lean);
  };

  /** The page blocks: a few sheets under each page, each a little wider than the one above. */
  const stack = (gutter: number) => {
    blocks.clear();
    for (const side of SIDES) {
      for (let layer = 0; layer < thick[side < 0 ? 0 : 1]; layer++) {
        const out = (BLOCK * (layer + 1)) / LAYERS;
        const [inner, outer] = [gutter * 0.25, gutter + 1 + out];
        const [a, b] = side > 0 ? [inner, outer] : [-outer, -inner];
        const z = -DEPTH.layer * (layer + 1) + 0.001;
        const seed = 40 + layer * 3 + side;
        const rim = new ShapeGeometry(cut(a - 0.0018, -HALF - out - 0.0022, b + 0.0018, HALF + out + 0.0018, 0.006, 0.0009, seed));
        blocks.put(rim, gilt, 0, 0, z - 0.0009, side > 0 ? 0 : 1);
        const leaf = new ShapeGeometry(cut(a, -HALF - out, b, HALF + out, 0.005, 0.0009, seed));
        blocks.put(leaf, sheets[layer], 0, 0, z, side > 0 ? 0 : 1);
      }
    }
    blocks.make();
  };

  return {
    group,
    leaves,
    endpaper,
    glow,
    shape(gutter, read) {
      // The block moves from the right hand to the left as the book is read.
      const next: [number, number] = [1 + Math.round((LAYERS - 1) * read), 1 + Math.round((LAYERS - 1) * (1 - read))];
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
    stage(to) {
      showing = to;
      show();
    },
    shade(strength) {
      underBook.opacity = underShade * strength;
    },
    dispose() {
      still.clear();
      boarded.clear();
      blocks.clear();
      owned.forEach((thing) => thing.dispose());
    },
  };
}
