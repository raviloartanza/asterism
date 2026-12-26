/**
 * The closed book (DESIGN.md, The Book), modelled here: two boards with rounded corners and
 * soft edges, a round spine with five raised bands and a hinge groove, a block whose edges
 * are gilt, and a brass clasp on the fore edge. The front cover, the spine, the block, and
 * the clasp are apart, the cover hung at its joint and the clasp at its hinge, so that the
 * book can be opened. Every surface carries the point of the unrolled leather it shows, in
 * scene units (view.ts), which the materials read.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CLOSED_BOOK } from "@/book/closed-book";
import { PAGE_WIDTH } from "@/book/types";
import { BOOK } from "./view";

const units = (length: number) => length / PAGE_WIDTH;
const { width: WIDE, board: BOARD, block: BLOCK, thickness: THICK, squares: SQUARES } = BOOK;
const HALF = BOOK.height / 2;

/** How round the corners at the fore edge and at the joint are (never less than the bevel), and how soft the edges. */
const CORNER = 0.03;
const HEEL = 0.013;
const BEVEL = 0.012;
/** Where the front board begins: just past the joint. */
const BOARD_FROM = units(CLOSED_BOOK.spine.joint[1]) - 0.002;
/** The spine's round: half an ellipse, this wide on the face and as deep as the book. */
const ROUND = units(CLOSED_BOOK.spine.round) + 0.003;
const DEEP = THICK / 2 - 0.002;
/** A raised band: how far it stands out, and half its breadth along the spine. */
const BAND = 0.0125;
const BAND_HALF = 0.02;
/** How many sections the leaves are sewn in, and how far each rounds out of the gilt. */
export const GATHERINGS = 7;
const SWELL = 0.0009;
/** The head cap's swelling where the leather is turned over the head band. */
const CAP = 0.0045;
/**
 * How the leather turns in over each end of the spine: the share of its round, and how far down.
 * A soft rim, and within it a floor as low as the block's edge, on which the head band lies.
 */
const LIP: [number, number][] = [
  [1, 0],
  [0.94, 0.0004],
  [0.87, 0.0018],
  [0.81, 0.005],
  [0.78, SQUARES + 0.002],
  [0, SQUARES + 0.002],
];
/** The head band's silk: how thick it lies, how far down, and how many times it is wound. */
const BAND_SILK = { radius: 0.0038, down: 0.008, turns: 34 };

export const CLASP = {
  y: HALF - units(CLOSED_BOOK.clasp.y),
  half: units(CLOSED_BOOK.clasp.width) / 2,
  tip: WIDE - units(CLOSED_BOOK.clasp.reach),
  /** The hinge at the back board's fore edge, about which the strap swings. */
  hinge: { x: WIDE + 0.006, z: -THICK + 0.022 },
  /** How high over the front board the strap runs, and half its thickness and breadth. */
  over: 0.006,
  thick: 0.0034,
  strap: 0.036,
};

const smooth = (from: number, to: number, value: number) => {
  const at = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return at * at * (3 - 2 * at);
};

/** A geometry from corners, their points on the unrolled leather, and the corners of its faces. */
function shaped(points: number[], uvs: number[], faces: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Rows of points, joined each to the next: `point` answers [x, y, z, u, v] for a row and a
 * column. A face looks to the side from which the columns run anticlockwise from the rows.
 */
function grid(rows: number, columns: number, point: (row: number, column: number) => number[]) {
  const points: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, y, z, u, v] = point(row, column);
      points.push(x, y, z);
      uvs.push(u, v);
      if (row === 0 || column === 0) continue;
      const at = row * columns + column;
      faces.push(at - columns - 1, at - 1, at, at - columns - 1, at, at - columns);
    }
  }
  return shaped(points, uvs, faces);
}

/** One piece made of several, which are let go; `apart` keeps each a group with its own material. */
function joined(pieces: BufferGeometry[], apart = false) {
  const flat = pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece));
  const one = mergeGeometries(flat, apart);
  for (const piece of new Set([...pieces, ...flat])) piece.dispose();
  return one;
}

/** A rectangle with corners of the given radii, from the lower left one round to the upper left. */
function rounded(x0: number, y0: number, x1: number, y1: number, [a, b, c, d]: number[]) {
  const shape = new Shape();
  shape.moveTo(x0 + a, y0);
  shape.lineTo(x1 - b, y0);
  shape.absarc(x1 - b, y0 + b, b, -Math.PI / 2, 0, false);
  shape.lineTo(x1, y1 - c);
  shape.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2, false);
  shape.lineTo(x0 + d, y1);
  shape.absarc(x0 + d, y1 - d, d, Math.PI / 2, Math.PI, false);
  shape.lineTo(x0, y0 + a);
  shape.absarc(x0 + a, y0 + a, a, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** A shape given thickness, its front face at `front`, its edges soft within its own outline. */
function slab(shape: Shape, front: number, thick: number, bevel: number, middle: [number, number]) {
  const depth = thick - 2 * bevel;
  const top = depth + bevel;
  const point = (corners: number[], at: number) => new Vector2(corners[3 * at], corners[3 * at + 1]);
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 8,
    // The leather goes on round each edge: what lies past the face is as far out on the hide.
    UVGenerator: {
      generateTopUV: (_, corners, ...face) => face.map((at) => point(corners, at)),
      generateSideWallUV: (_, corners, ...face) => {
        const [a, b] = face;
        const along = Math.abs(corners[3 * a] - corners[3 * b]) > Math.abs(corners[3 * a + 1] - corners[3 * b + 1]);
        return face.map((at) => {
          const spot = point(corners, at);
          const down = Math.max(0, top - corners[3 * at + 2]);
          if (along) spot.y += Math.sign(spot.y - middle[1]) * down;
          else spot.x += Math.sign(spot.x - middle[0]) * down;
          return spot;
        });
      },
    },
  });
  geometry.translate(0, 0, front - top);
  return geometry;
}

const frontBoard = () =>
  slab(
    rounded(BOARD_FROM, -HALF, WIDE, HALF, [HEEL, CORNER, CORNER, HEEL]),
    0,
    BOARD,
    BEVEL,
    [(BOARD_FROM + WIDE) / 2, 0],
  );

/**
 * The soft edge that goes down into the joint is shaded as the face it leaves. The spine
 * stands between it and the light behind, which nothing here casts a shadow of: left as it
 * is, it glints, a line too thin to be drawn whole.
 */
function shadedInJoint(piece: BufferGeometry) {
  const at = piece.getAttribute("position");
  const normal = piece.getAttribute("normal");
  for (let i = 0; i < at.count; i++) {
    if (at.getX(i) < BOARD_FROM + BEVEL && normal.getX(i) < 0 && normal.getZ(i) >= 0) normal.setXYZ(i, 0, 0, 1);
  }
  return piece;
}

/** The valley of the joint: across it from the spine's round to under a board's soft edge. */
const VALLEY: [number, number][] = [
  [ROUND - 0.006, -0.0022],
  [ROUND + 0.004, -0.0046],
  [ROUND + 0.012, -0.0092],
  [ROUND + 0.02, -0.0118],
  [BOARD_FROM + 0.001, -0.0122],
  [BOARD_FROM + 0.008, -0.0104],
];

/** The front joint, its leather closed over the board's thickness at head and tail. */
function groove() {
  const face = grid(2, VALLEY.length, (row, column) => {
    const [x, z] = VALLEY[column];
    const y = row ? -HALF : HALF;
    return [x, y, z, x, y];
  });
  const ends = [-1, 1].map((end) => {
    const points = VALLEY.flatMap(([x, z]) => [x, end * HALF, z, x, end * HALF, -BOARD]);
    const uvs = VALLEY.flatMap(([x]) => [x, end * HALF, x, end * HALF]);
    const faces = VALLEY.slice(1).flatMap((_, at) => {
      const [a, b, c, d] = [2 * at, 2 * at + 1, 2 * at + 2, 2 * at + 3];
      // Wound to look out of the head, or out of the tail.
      return end > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
    });
    return shaped(points, uvs, faces);
  });
  return joined([face, ...ends]);
}

/**
 * The back board has no joint of its own: it lies against whatever the book lies on, and a
 * joint would show only at the tail, as a step. It runs on into the spine instead, so that
 * one soft edge goes from the fore edge to the round.
 */
const backBoard = () =>
  slab(
    rounded(ROUND - 0.009, -HALF, WIDE, HALF, [HEEL, CORNER, CORNER, HEEL]),
    -THICK + BOARD,
    BOARD,
    BEVEL,
    [(BOARD_FROM + WIDE) / 2, 0],
  );

/** How far along the round from the front joint each step of it lies, in scene units. */
function arcs(steps: number) {
  const along = [0];
  let last = [ROUND, -THICK / 2 + DEEP];
  for (let step = 1; step <= steps; step++) {
    const angle = Math.PI / 2 - (Math.PI * step) / steps;
    const here = [ROUND - ROUND * Math.cos(angle), -THICK / 2 + DEEP * Math.sin(angle)];
    along.push(along[step - 1] + Math.hypot(here[0] - last[0], here[1] - last[1]));
    last = here;
  }
  return along;
}

const STEPS = 24;
const ARCS = arcs(STEPS);
/** Where the spine's true middle lies on the unrolled leather: its title runs down it. */
export const SPINE_MIDDLE = ROUND - ARCS[STEPS / 2];
/** Where the clasp's brass lies on the front board: the leather is dim round it. */
export const UNDER_CLASP = {
  from: CLASP.tip - 0.026,
  y: CLASP.y,
  half: CLASP.half,
};
/**
 * How much of that shade is left with the clasp this far open, 0 to 1: the strap takes it with
 * it as it lifts off the board.
 */
export const strapShade = (clasped: number) => Math.max(0, 1 - clasped * 3);
/** The bands' places up the book. */
export const BANDS = CLOSED_BOOK.spine.bands.map((from) => HALF - units(from));

function spine() {
  const heights = new Set<number>([-HALF, HALF]);
  for (let y = -HALF; y < HALF; y += 0.06) heights.add(y);
  for (const band of BANDS) for (let step = -6; step <= 6; step++) heights.add(band + (step / 6) * BAND_HALF);
  for (const end of [-1, 1]) for (const from of [0.004, 0.008, 0.012, 0.018]) heights.add(end * (HALF - from));
  const rows = [...heights].sort((a, b) => a - b);

  const surface = (y: number, step: number) => {
    const angle = Math.PI / 2 - (Math.PI * step) / STEPS;
    let [x, z] = [ROUND - ROUND * Math.cos(angle), -THICK / 2 + DEEP * Math.sin(angle)];
    const length = Math.hypot(Math.cos(angle) / ROUND, Math.sin(angle) / DEEP);
    const [outX, outZ] = [-Math.cos(angle) / ROUND / length, Math.sin(angle) / DEEP / length];
    // A band goes right across the spine, and ends short of the joints.
    const full = smooth(0, 0.16, Math.cos(angle));
    let rise = CAP * (1 - smooth(0, 0.02, HALF - Math.abs(y))) * full;
    for (const band of BANDS) rise += BAND * (1 - smooth(0.35, 1, Math.abs(y - band) / BAND_HALF)) * full;
    x += outX * rise;
    z += outZ * rise;
    return [x, y, z, ROUND - ARCS[step], y];
  };

  const round = grid(rows.length, STEPS + 1, (row, step) => surface(rows[row], step));
  // Head and tail are closed, so that nothing is seen into. Each end is its own small piece
  // of skin, turned in as a soft lip, with neither the gold nor the bands of the spine; behind
  // it a wall shuts the hollow off where the boards stand out past the block.
  const ends = [-1, 1].flatMap((end) => {
    const lip = grid(LIP.length, STEPS + 1, (row, column) => {
      const [share, down] = LIP[end > 0 ? row : LIP.length - 1 - row];
      const [x, , z] = surface(end * HALF, column);
      const at = [ROUND + (x - ROUND) * share, -THICK / 2 + (z + THICK / 2) * share];
      return [at[0], end * (HALF - down), at[1], at[0], at[1] + THICK / 2];
    });
    // From the head or the tail to just under the block's edge.
    const slot = (at: number) => end * (at === (end > 0 ? 0 : 1) ? HALF - SQUARES - 0.004 : HALF);
    const wall = grid(2, 2, (row, column) => {
      const z = column ? -BOARD : BOARD - THICK;
      return [ROUND, slot(row), z, slot(row), z + THICK / 2];
    });
    return { lip, wall };
  });
  // Three groups: the round, which takes the gold; the leather turned in at its ends, which
  // takes none; and behind that the dark of the hollow.
  return joined([round, joined(ends.map(({ lip }) => lip)), joined(ends.map(({ wall }) => wall))], true);
}

/**
 * The head bands: silk wound close about a cord that lies across the block's back at head and
 * tail, as in the open book (binding.ts). Each turn stands round from the next.
 */
function headBands() {
  const { radius, down, turns } = BAND_SILK;
  const ALONG = 2 * turns;
  const SIDES = 8;
  const reach = BLOCK / 2 - 0.004;
  return joined(
    [-1, 1].map((end) => {
      const path = new CatmullRomCurve3(
        Array.from({ length: 9 }, (_, i) => {
          const across = i / 4 - 1;
          return new Vector3(ROUND - 0.006 - 0.022 * (1 - across * across), end * (HALF - down), -THICK / 2 + reach * across);
        }),
      );
      const cord = new TubeGeometry(path, ALONG, radius, SIDES);
      const at = cord.getAttribute("position");
      const spot = new Vector3();
      for (let i = 0; i <= ALONG; i++) {
        const middle = path.getPointAt(i / ALONG);
        for (let j = 0; j <= SIDES; j++) {
          const corner = i * (SIDES + 1) + j;
          spot.fromBufferAttribute(at, corner).sub(middle);
          spot.multiplyScalar(i % 2 ? 1 : 0.76).add(middle);
          at.setXYZ(corner, spot.x, spot.y, spot.z);
        }
      }
      cord.computeVertexNormals();
      return cord;
    }),
  );
}

/**
 * The block's three edges that show: the fore edge a little hollow, the head, and the tail,
 * each rounding out a little with every section, so that the gilt catches the light in lines.
 */
function block() {
  const from = ROUND;
  const edge = WIDE - SQUARES;
  const STEPS_EACH = 5;
  const STACK = GATHERINGS * STEPS_EACH;
  const depth = (step: number) => -BOARD - (BLOCK * step) / STACK;
  const swell = (step: number) => SWELL * (Math.sin((Math.PI * (step % STEPS_EACH)) / STEPS_EACH) - 0.6);
  const hollow = (step: number) => edge - 0.005 * Math.sin((Math.PI * step) / STACK) + swell(step);
  const half = (step: number) => HALF - SQUARES + swell(step);
  const fore = grid(2, STACK + 1, (row, step) => {
    const y = row ? -half(step) : half(step);
    return [hollow(step), y, depth(step), y, depth(step)];
  });
  const ends = [-1, 1].map((end) =>
    grid(2, STACK + 1, (row, step) => {
      // The one row at the spine, the other at the fore edge; wound so that each faces out.
      const x = (end > 0 ? 1 - row : row) ? from : hollow(step);
      return [x, end * half(step), depth(step), x, depth(step)];
    }),
  );
  return joined([fore, ...ends]);
}

/** A band of brass bent along `path` (x and z), flat across it, its edges chamfered. */
function strap(path: [number, number][], breadth: (share: number) => number) {
  const { y, thick } = CLASP;
  const edge = 0.0024;
  const section = (half: number): [number, number][] => [
    [-thick, -half + edge],
    [-thick, half - edge],
    [-thick + edge, half],
    [thick - edge, half],
    [thick, half - edge],
    [thick, -half + edge],
    [thick - edge, -half],
    [-thick + edge, -half],
  ];
  // Out of the bend at each point of the path, square to the way it runs.
  const normals = path.map((_, at) => {
    const [ax, az] = path[Math.max(0, at - 1)];
    const [bx, bz] = path[Math.min(path.length - 1, at + 1)];
    const length = Math.hypot(bx - ax, bz - az);
    return [(bz - az) / length, -(bx - ax) / length];
  });
  const faces = Array.from({ length: 8 }, (_, side) =>
    grid(path.length, 2, (row, column) => {
      const [out, across] = section(breadth(row / (path.length - 1)))[(side + column) % 8];
      const [x, z] = path[row];
      const [nx, nz] = normals[row];
      return [x + nx * out, y + across, z + nz * out, x + nx * out, y + across];
    }),
  );
  return joined(faces);
}

/** The path from the hinge up the fore edge, round onto the front board, to the tongue. */
function claspPath(): [number, number][] {
  const { hinge, over } = CLASP;
  const bend = 0.012;
  const up = WIDE + 0.0075;
  const path: [number, number][] = [
    [hinge.x, hinge.z],
    [up, hinge.z + 0.02],
    [up, -0.07],
    [up, over - bend],
  ];
  for (let step = 1; step <= 6; step++) {
    const angle = (Math.PI / 2) * (step / 6);
    path.push([up - bend + bend * Math.cos(angle), over - bend + bend * Math.sin(angle)]);
  }
  path.push([WIDE - 0.035, over], [WIDE - 0.066, over]);
  return path;
}

/**
 * Brass is never dead flat: the faces that look out, and their backs, lean away from the
 * middle, so that the light runs across them as it does over a polished piece.
 */
function domed(piece: BufferGeometry, x: number, y: number, reach: number) {
  const at = piece.getAttribute("position");
  const normal = piece.getAttribute("normal");
  for (let i = 0; i < at.count; i++) {
    const face = normal.getZ(i);
    if (Math.abs(face) < 0.99) continue;
    const [across, up] = [((at.getX(i) - x) / reach) * 0.3, ((at.getY(i) - y) / reach) * 0.3];
    const length = Math.hypot(across, up, 1);
    normal.setXYZ(i, across / length, up / length, Math.sign(face) / length);
  }
  return piece;
}

/** A small dome, its flat side down on the face at z. */
function stud(x: number, y: number, z: number, radius: number) {
  const dome = new SphereGeometry(radius, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(x, y, z);
  return dome;
}

/** A piece's face and its back apart: the triangles that look out or along, and those away. */
function backed(piece: BufferGeometry): [BufferGeometry, BufferGeometry] {
  const normal = piece.getAttribute("normal");
  const [face, back]: number[][] = [[], []];
  for (let i = 0; i < normal.count; i += 3) {
    const away = normal.getZ(i) + normal.getZ(i + 1) + normal.getZ(i + 2) < -0.75;
    (away ? back : face).push(i, i + 1, i + 2);
  }
  const taken = (at: number[]) => piece.clone().setIndex(at).toNonIndexed();
  const apart: [BufferGeometry, BufferGeometry] = [taken(face), taken(back)];
  piece.dispose();
  return apart;
}

/** The end of the strap, broad and pointed, which holds the engraving; its face and its back. */
function tongue() {
  const { y, half, tip, over } = CLASP;
  const root = WIDE - 0.05;
  const shoulder = WIDE - 0.092;
  const shape = new Shape();
  shape.moveTo(root, y - 0.044);
  shape.quadraticCurveTo(WIDE - 0.068, y - half, shoulder, y - half);
  shape.quadraticCurveTo(tip + 0.004, y - half * 0.72, tip, y);
  shape.quadraticCurveTo(tip + 0.004, y + half * 0.72, shoulder, y + half);
  shape.quadraticCurveTo(WIDE - 0.068, y + half, root, y + 0.044);
  shape.lineTo(root, y - 0.044);
  const made = slab(shape, over + 0.0066, 0.0066, 0.0022, [(tip + root) / 2, y]);
  // The engraving is laid over the whole tongue.
  const at = made.getAttribute("position");
  const uv = made.getAttribute("uv");
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) - tip) / (root - tip), (at.getY(i) - y + half) / (2 * half));
  return backed(domed(made, (tip + root) / 2, y, half));
}

/** The plate on the board under the tongue, and the pin that comes up through it. */
function catchPlate() {
  const { y, tip } = CLASP;
  const [x0, x1] = [tip - 0.03, tip + 0.034];
  const plate = slab(rounded(x0, y - 0.04, x1, y + 0.04, [0.012, 0.012, 0.012, 0.012]), 0.0038, 0.0046, 0.0016, [
    (x0 + x1) / 2,
    y,
  ]);
  const pin = stud(tip + 0.03, y, 0.0128, 0.0095);
  const rivets = [-1, 1].map((side) => stud(x0 + 0.011, y + side * 0.027, 0.0038, 0.0045));
  return joined([domed(plate, (x0 + x1) / 2, y, 0.045), pin, ...rivets]);
}

export type ClosedMaterials = {
  /** The leather that the gold of the cover is laid on: the front board's and the spine's. */
  gilded: Material;
  leather: Material;
  /** The leather turned in at the head and tail of the spine, which lies in the dark. */
  cap: Material;
  /** What is seen into between the boards at head and tail. */
  hollow: Material;
  gilt: Material;
  brass: Material;
  engraved: Material;
  /** The silk of the head bands. */
  silk: Material;
};

/** The book, made a part at a time: it stops after each, so that the page may answer. */
export function* closedBookInPieces(materials: ClosedMaterials) {
  const geometries: BufferGeometry[] = [];
  const mesh = (geometry: BufferGeometry, material: Material | Material[]) => {
    geometries.push(geometry);
    return new Mesh(geometry, material);
  };
  /** A group that turns about a point: what it holds is built in the book's own space. */
  const hung = (x: number, z: number, parts: Mesh[]) => {
    const group = new Group();
    group.position.set(x, 0, z);
    for (const part of parts) {
      part.geometry.translate(-x, 0, -z);
      group.add(part);
    }
    return group;
  };

  const front = mesh(joined([shadedInJoint(frontBoard()), groove()]), materials.gilded);
  const cover = hung(units(CLOSED_BOOK.spine.joint[1]), -BOARD / 2, [front, mesh(catchPlate(), materials.brass)]);
  yield;
  const back = mesh(backBoard(), materials.leather);
  yield;
  const round = mesh(spine(), [materials.gilded, materials.cap, materials.hollow]);
  yield;
  const leaves = mesh(block(), materials.gilt);
  const bands = mesh(headBands(), materials.silk);
  yield;

  const knuckle = new CylinderGeometry(0.0085, 0.0085, 0.082, 12);
  knuckle.translate(CLASP.hinge.x, CLASP.y, CLASP.hinge.z);
  const rivets = [-1, 1].map((side) => stud(WIDE - 0.022, CLASP.y + side * 0.021, CLASP.over + CLASP.thick, 0.0052));
  const [face, behind] = tongue();
  const clasp = hung(CLASP.hinge.x, CLASP.hinge.z, [
    mesh(
      joined([
        strap(claspPath(), (share) => CLASP.strap + 0.011 * smooth(0.6, 1, share)),
        knuckle,
        ...rivets,
        behind,
      ]),
      materials.brass,
    ),
    mesh(face, materials.engraved),
  ]);

  const group = new Group();
  group.add(cover, round, back, leaves, bands, clasp);
  return {
    group,
    parts: { cover, board: front, spine: round, back, block: leaves, bands, clasp },
    dispose: () => geometries.forEach((geometry) => geometry.dispose()),
  };
}

/** The book, made at one go. */
export function closedBook(materials: ClosedMaterials) {
  const making = closedBookInPieces(materials);
  let made = making.next();
  while (!made.done) made = making.next();
  return made.value;
}
