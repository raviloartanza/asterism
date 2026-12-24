/**
 * The room as it is cut (DESIGN.md, Art Direction): every sheet of card, the paint on it,
 * where it lies, and the crease it turns on. Plain data in drawing units, 100 to one unit of
 * the world: x to the right, y down from the floor at the wall, z toward the visitor. The 3D
 * room cuts and folds these sheets; the flat room (PRD NFR-09) draws the same ones.
 */
import type { Framing } from "./framing";
import type { SWAYS } from "./motion";
import type { GroupName } from "./opening";
import { poly, scallops, seeded, type Corner } from "./path";

/** The card a sheet is cut from: a token of tokens.css, `--color-card-<paint>`. */
export const PAINTS = [
  "wall",
  "wall-deep",
  "wall-lit",
  "floor",
  "floor-lit",
  "floor-deep",
  "cream",
  "cream-deep",
  "kraft",
  "kraft-deep",
  "chili",
  "chili-deep",
  "corn",
  "corn-deep",
  "pandan",
  "pandan-deep",
  "pandan-lit",
  "plum",
  "hill-far",
  "sky",
  "night",
  "moon",
  "ink",
] as const;
export type Paint = (typeof PAINTS)[number];

export const PIECES = [
  "floor",
  "wall",
  "window",
  "outside",
  "clouds",
  "sky",
  "moon",
  "lamp",
  "rug",
  "plant",
  "cactus",
  "ladder",
  "shelf",
] as const;
export type Piece = (typeof PIECES)[number];

export type Card = {
  piece: Piece;
  name?: string;
  /** The outlines, in the card's own plane: one shape, or several cut at once. */
  d: string;
  /** Cut through it. */
  holes?: string;
  paint: Paint;
  hinge: string;
  /** Where its back lies, along the axis across its plane. */
  z: number;
  /** How thick it shows. */
  t: number;
  /** Upright and facing the visitor, lying flat (the path's y is the depth), or edge on. */
  plane: "front" | "floor" | "side";
  /** A crease across the card: the part on one side of it lies at `angle` to the other. */
  fold?: { a: Corner; b: Corner; angle: number };
  /** The card turned about an upright crease at `x`. */
  turn?: { x: number; angle: number };
  /** How much lamplight comes through it by night, and when its lamp comes on, 0 to 1. */
  glow?: number;
  order?: number;
  /** A small piece that a slow device leaves out. */
  small?: boolean;
};

export type Hinge = {
  parent?: string;
  at: [x: number, y: number, z: number];
  axis: "x" | "y" | "z";
  /** The angle folded, and in place. */
  folded: number;
  rest: number;
  /** How far off its place it is while folded. */
  drop?: [x: number, y: number, z: number];
  /** The step of the opening that moves it, and the one with which it first shows. */
  move: GroupName | null;
  appears: GroupName;
  sway?: keyof typeof SWAYS;
  /** How far off its place it is by day, for what comes with the night, and the other way. */
  byDay?: [x: number, y: number, z: number];
  byNight?: [x: number, y: number, z: number];
};

/** A soft shadow baked where one sheet keeps the light from another. */
export type Shade = {
  hinge: string;
  plane: "front" | "floor";
  /** The centre, the size, and the height or depth it lies at. */
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  strength: number;
  shape: "round" | "box" | "band";
  /** The piece that casts it: it darkens as that one arrives. */
  casts: GroupName;
};

/** The soft light round a lamp by night, carried by the hinge its lamp hangs on. */
export type Halo = { hinge: string; x: number; y: number; z: number; size: number; strength: number };

/** A row of the shelf, where books will stand spine out. */
export type Row = { left: number; right: number; floor: number; ceiling: number; back: number; front: number };

export type Room = {
  framing: Framing;
  cards: Card[];
  hinges: Record<string, Hinge>;
  shades: Shade[];
  halos: Halo[];
  rows: Row[];
  anchors: {
    /** Where the button that takes a blank book stands. */
    take: [x: number, y: number, z: number];
    /** The points of the shelf's edge the tags hang from. */
    tags: [x: number, y: number, z: number][];
  };
};

const PI = Math.PI;
const DEGREE = PI / 180;
/** The back and the front of the shelf. */
const BACK = 32;
const FRONT = 90;
/** Just under the floor: where a piece lies before it stands up. */
const SUNK: [number, number, number] = [0, 12, 0];

/** A rectangle cut by hand. */
const slab = (x0: number, y0: number, x1: number, y1: number, seed: number, round = 0, wander = 0.7) =>
  poly(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    { seed, round, wander },
  );

/** An oval no compass drew. */
/** A four-point star, none of its points quite the length of another. */
function sparkle(x: number, y: number, size: number, seed: number): string {
  return poly([[x, y - size * 1.5], [x + size * 0.5, y - size * 0.4], [x + size * 1.4, y], [x + size * 0.4, y + size * 0.5], [x, y + size * 1.3], [x - size * 0.5, y + size * 0.4], [x - size * 1.3, y], [x - size * 0.4, y - size * 0.5]], { seed, wander: 0.15 });
}

function oval(cx: number, cy: number, rx: number, ry: number, seed: number, points = 9): string {
  const random = seeded(seed);
  const at = Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * 2 * PI + (random() - 0.5) * 0.3;
    const reach = 0.92 + random() * 0.16;
    return [cx + Math.cos(angle) * rx * reach, cy + Math.sin(angle) * ry * reach] as Corner;
  });
  const middle = (i: number): Corner => [
    (at[i][0] + at[(i + 1) % points][0]) / 2,
    (at[i][1] + at[(i + 1) % points][1]) / 2,
  ];
  const n = (value: number) => +value.toFixed(2);
  let d = `M${n(middle(points - 1)[0])} ${n(middle(points - 1)[1])}`;
  for (let i = 0; i < points; i++) d += ` Q${n(at[i][0])} ${n(at[i][1])} ${n(middle(i)[0])} ${n(middle(i)[1])}`;
  return `${d} Z`;
}

type Extra = Partial<Omit<Card, "d" | "paint" | "hinge" | "piece">>;

/** Cards of one piece, on one hinge unless a card says otherwise. */
function cutter(cards: Card[], piece: Piece, hinge: string) {
  return (paint: Paint, z: number, d: string, extra: Extra & { hinge?: string } = {}) => {
    cards.push({ piece, hinge, d, paint, z, t: 2.4, plane: "front", ...extra });
  };
}

type Layout = {
  half: number;
  wide: boolean;
  window: Framing["window"];
  lamp: { x: number; bottom: number };
  plant: { x: number; z: number; scale: number };
  cactus: { x: number; z: number; scale: number };
  /** The ladder's two rails, out from the shelf's half width, and how far a rung's tab shows. */
  ladder: { head: [number, number]; foot: [number, number]; tab: number };
  rug: { left: number; right: number; back: number; front: number };
  side: number;
};

function layoutOf({ kind, shelf, window }: Framing): Layout {
  const half = shelf / 2;
  if (kind === "wide") {
    return {
      half,
      wide: true,
      window,
      lamp: { x: 222, bottom: -238 },
      plant: { x: half + 90, z: 66, scale: 0.9 },
      cactus: { x: -(half + 58), z: 74, scale: 1 },
      ladder: { head: [-8, 14], foot: [24, 54], tab: 8 },
      rug: { left: -122, right: 132, back: 104, front: 180 },
      side: 258,
    };
  }
  const phone = half < 120;
  return {
    half,
    wide: false,
    window,
    lamp: { x: phone ? 62 : 74, bottom: -316 },
    // Low and well forward: what it covers of a shelf, a book put back would jump behind.
    plant: { x: -(half - (phone ? 28 : 2)), z: phone ? 240 : 216, scale: phone ? 0.34 : 0.5 },
    // Both clear of the niches' right end, where the last book of a row comes to rest.
    cactus: { x: half - (phone ? 16 : 4), z: phone ? 236 : 184, scale: phone ? 0.42 : 0.66 },
    ladder: phone ? { head: [-6, 6], foot: [-5, 8], tab: 4 } : { head: [-3, 13], foot: [1, 19], tab: 8 },
    rug: { left: -half + 16, right: half - 8, back: 122, front: 226 },
    side: half + 44,
  };
}

// ——— The floor, folded up like a map ———

function floor(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const [left, right, front] = [-64, 60, 150];
  const panel = (name: string, at: Corner, parent: string | undefined, folded: number, move: GroupName) => {
    hinges[name] = { parent, at: [at[0], 0, at[1]], axis: at[1] ? "x" : "z", folded, rest: 0, move, appears: move };
  };
  // The middle flap comes over from behind and covers the sheet that was opened.
  hinges.floor = { at: [0, 0, -8], axis: "x", folded: -PI * 0.995, rest: 0, move: "floorMid", appears: "floorMid" };
  const sheet = (hinge: string, x0: number, x1: number, z0: number, z1: number, seed: number, paint: Paint = "floor") => {
    const cut = cutter(cards, "floor", hinge);
    cut(paint, -1.2, slab(x0, z0, x1, z1, seed, 1.5), { plane: "floor", t: 2.4 });
    // The fold of the spread shows as a pressed line, a hair over the card.
    if (x1 - x0 < 300) cut("floor-deep", 1.25, slab(x1 - 1.4, z0 + 1, x1 - 0.2, z1 - 1, seed + 1, 0, 0.3), { plane: "floor", t: 0.3 });
  };
  sheet("floor", left, right, -8, front, 11);

  const span = 150;
  let parent: string | undefined;
  for (let i = 0; i < 3; i++) {
    const x = left - i * span;
    panel(`floorLeft${i}`, [x, 0], parent, i % 2 ? PI * 0.995 : -PI * 0.995, ([`floorLeft`, `floorLeft1`, `floorLeft2`] as const)[i]);
    // Every other panel catches the light, as the folds of a map do.
    sheet(`floorLeft${i}`, x - span, x, -8, front, 20 + i, i % 2 ? "floor" : "floor-lit");
    parent = `floorLeft${i}`;
  }
  parent = undefined;
  for (let i = 0; i < 3; i++) {
    const x = right + i * span;
    panel(`floorRight${i}`, [x, 0], parent, i % 2 ? -PI * 0.995 : PI * 0.995, ([`floorRight`, `floorRight1`, `floorRight2`] as const)[i]);
    sheet(`floorRight${i}`, x, x + span, -8, front, 30 + i, i % 2 ? "floor" : "floor-lit");
    parent = `floorRight${i}`;
  }
  // A way traced across the map to the shelf: dashes of no one length.
  const { back, front: near, left: from } = layout.rug;
  const way: Corner[] = layout.wide
    ? [[from - 176, near + 58], [from - 140, near + 30], [from - 92, near + 34], [from - 52, near + 8], [from - 26, back + 30]]
    : [];
  const random = seeded(43);
  // Each dash rides on the panel it lies on.
  const dashes: Record<string, string> = {};
  for (let i = 0; i < way.length - 1; i++) {
    const [ax, az] = way[i];
    const [bx, bz] = way[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    for (let at = 3; at < length - 6; at += 12 + random() * 4) {
      const to = Math.min(length, at + 5 + random() * 4);
      const point = (d: number, side: number) =>
        [ax + ((bx - ax) * d - (bz - az) * side) / length, az + ((bz - az) * d + (bx - ax) * side) / length] as Corner;
      const [x, z] = point(at, 0);
      // Past a crease it belongs to the next panel, or it would hang in the air as that one turns.
      const panelUnder = z > front - 2 ? "floorFront" : x < left - span ? "floorLeft1" : "floorLeft0";
      dashes[panelUnder] = `${dashes[panelUnder] ?? ""}${poly([point(at, -1.3), point(to, -1.1), point(to, 1.3), point(at, 1.1)], { seed: 44 + i, wander: 0.25 })} `;
    }
  }
  for (const [hinge, d] of Object.entries(dashes)) {
    cutter(cards, "floor", hinge)("cream", 1.3, d.trim(), { plane: "floor", t: 0.5, small: true });
  }

  // The near panel comes out from underneath: turning over the top, it would stand before the
  // eye and hide the room.
  panel("floorFront", [0, front], undefined, PI * 0.995, "floorFront");
  sheet("floorFront", -514, 510, front, 470, 41);
  cutter(cards, "floor", "floorFront")("floor-deep", 1.25, slab(-500, front + 1, 500, front + 2.6, 42, 0, 0.5), {
    plane: "floor",
    t: 0.4,
  });
}

// ——— The wall: three panels and the two sides of the stage ———

/** Half the width of the wall's middle panel. */
const innerOf = (layout: Layout) => (layout.wide ? 118 : 100);
const windowOn = (layout: Layout) =>
  layout.window.x + layout.window.width / 2 < -innerOf(layout) ? "wallLeft" : "wallMid";

/** A cutting of paper pasted on the wall: a sprig, a diamond, or a punched dot. */
function cutting(kind: number, x: number, y: number, turn: number, seed: number): string[] {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (u: number, v: number): Corner => [x + (u * c - v * s) * 1.35, y + (u * s + v * c) * 1.35];
  const leaf = (lean: number, far: number) => {
    const [ax, ay] = at(0, 3);
    const [bx, by] = at(Math.sin(lean - 0.5) * far * 0.8, -Math.cos(lean - 0.5) * far * 0.8);
    const [tx, ty] = at(Math.sin(lean) * far, -Math.cos(lean) * far);
    const [cx, cy] = at(Math.sin(lean + 0.55) * far * 0.75, -Math.cos(lean + 0.55) * far * 0.75);
    return `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${bx.toFixed(1)} ${by.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)} Z`;
  };
  if (kind === 0) return [leaf(-0.75, 10), leaf(0.15, 12), leaf(1, 8.5)];
  if (kind === 1) return [poly([at(0, -5.5), at(3.6, 0.4), at(0.4, 5), at(-3.8, -0.6)], { seed, wander: 0.3 })];
  return [oval(x, y, 3.4, 3.2, seed, 6)];
}

/** Scattered by hand: [x, y, kind, turn]. No rows, no pairs. */
const CUTTINGS: [number, number, number, number][] = [
  [-240, -292, 0, -0.3],
  [-188, -268, 2, 0],
  [-122, -346, 1, 0.4],
  [-96, -286, 0, 0.5],
  [-34, -322, 2, 0],
  [18, -292, 0, -0.6],
  [88, -338, 1, -0.2],
  [142, -296, 0, 0.2],
  [204, -332, 2, 0],
  [236, -262, 0, -0.5],
  [182, -224, 1, 0.3],
  [-228, -354, 1, -0.4],
  [52, -382, 0, 0.7],
  [-168, -398, 0, -0.1],
  [116, -404, 2, 0],
  [246, -386, 0, 0.45],
  [-58, -424, 1, 0.1],
  [178, -168, 0, -0.35],
  [-142, -150, 2, 0],
  [-72, -462, 0, -0.5],
  [28, -486, 2, 0],
  [96, -452, 0, 0.3],
  [-112, -512, 1, -0.2],
  [62, -544, 0, -0.4],
];

function wall(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { window: w, side } = layout;
  const inner = innerOf(layout);
  hinges.wallMid = { at: [0, 0, 0], axis: "x", folded: -PI / 2, rest: 0, move: "wallMid", appears: "wallMid" };
  for (const [name, sign] of [
    ["wallLeft", -1],
    ["wallRight", 1],
  ] as const) {
    hinges[name] = {
      parent: "wallMid",
      at: [sign * inner, 0, -1],
      axis: "y",
      folded: sign * PI * 0.99,
      rest: 0,
      move: name,
      appears: "wallMid",
    };
  }

  const opening = `M${w.x - w.width / 2} ${w.sill} L${w.x - w.width / 2 + 0.6} ${w.spring} C${w.x - w.width / 2 + 1} ${w.spring - 24} ${w.x - 22} ${w.top} ${w.x + 1} ${w.top} C${w.x + 25} ${w.top + 1} ${w.x + w.width / 2} ${w.spring - 22} ${w.x + w.width / 2 - 0.4} ${w.spring} L${w.x + w.width / 2} ${w.sill} Z`;

  const panel = (hinge: string, x0: number, x1: number, seed: number, turn?: Card["turn"]) => {
    const cut = cutter(cards, "wall", hinge);
    const sheet = slab(x0, -900, x1, 0, seed, 0, 0.5);
    cut(turn ? "wall-deep" : "wall", -3, sheet, { t: 3, turn, holes: hinge === windowOn(layout) && !turn ? opening : undefined });
    // The lower wall is a second sheet pasted on, its head cut in uneven waves.
    const waves = Math.max(2, Math.round((x1 - x0) / 26));
    const random = seeded(seed + 7);
    let d = `M${x0} 0 L${x0} -52`;
    let x = x0;
    for (let i = 0; i < waves; i++) {
      const next = i === waves - 1 ? x1 : x + ((x1 - x0) / waves) * (0.8 + random() * 0.4);
      d += ` Q${((x + next) / 2).toFixed(1)} ${(-61 - random() * 5).toFixed(1)} ${next.toFixed(1)} ${(-52 + random() * 2 - 1).toFixed(1)}`;
      x = next;
    }
    cut(turn ? "wall" : "wall-deep", 0, `${d} L${x1} 0 Z`, { t: 2, turn });
    cut("cream-deep", 2, slab(x0 + 1, -47, x1 - 1, -42.5, seed + 3, 1, 0.4), { t: 1.4, turn });
    // Punched along the rail, one hole after another, none quite in step.
    let holes = "";
    for (let at = x0 + 12; at < x1 - 8; at += 17 + random() * 7) holes += ` ${oval(at, -44.8, 1.1, 1.1, seed + 9, 5)}`;
    cut("wall-deep", 3.4, holes.trim() || oval(x0 + 8, -44.8, 1.1, 1.1, seed, 5), { t: 0.4, turn, small: true });
  };

  panel("wallMid", -inner, inner, 51);
  panel("wallLeft", -side, -inner, 53);
  panel("wallRight", inner, side, 55);
  // The sides of the stage stand forward from the creases at the wall's ends.
  panel("wallLeft", -side - 200, -side, 57, { x: -side, angle: 34 * DEGREE });
  panel("wallRight", side, side + 200, 59, { x: side, angle: -34 * DEGREE });
  for (const [hinge, x] of [
    ["wallLeft", -side],
    ["wallLeft", -inner],
    ["wallRight", inner],
    ["wallRight", side],
  ] as const) {
    const cut = cutter(cards, "wall", hinge);
    cut("wall-deep", 0.1, slab(x - 1.3, -900, x, -53, 61, 0, 0.25), { t: 0.3 });
    cut("wall-lit", 0.1, slab(x, -900, x + 1, -53, 62, 0, 0.25), { t: 0.3 });
  }

  // A tall screen keeps fewer of them (DESIGN.md, Effects: Pop-up unfold).
  CUTTINGS.filter((_, i) => layout.wide || i % 3 !== 2).forEach(([x, y, kind, turn], i) => {
    const nearWindow = Math.abs(x - w.x) < w.width + 8 && y > w.top - 26 && y < w.sill + 10;
    if (nearWindow || Math.abs(x) > side - 8) return;
    const hinge = x < -inner ? "wallLeft" : x > inner ? "wallRight" : "wallMid";
    const cut = cutter(cards, "wall", hinge);
    // Most are a shade paler than the wall; every third is a shade deeper, a few are cream.
    const paint = i % 7 === 3 ? "cream" : i % 3 === 1 ? "wall-deep" : "wall-lit";
    // Each is mounted a little off a deeper one, so that it reads as laid on and not printed.
    cut("wall-deep", 0, cutting(kind, x + 2.4, y + 3.2, turn, 70 + i).join(" "), { t: 0.8, small: true });
    cut(paint, 0.9, cutting(kind, x, y, turn, 70 + i).join(" "), { t: 1.6, small: true });
  });
}

// ——— The window: frame, shutters, sill, and what stands on it ———

function windowCards(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { window: w } = layout;
  const on = windowOn(layout);
  const cut = cutter(cards, "window", on);
  const [x0, x1] = [w.x - w.width / 2, w.x + w.width / 2];
  // `foot` lifts the lower edge, so that a hole lies wholly inside the sheet it is cut from.
  const arch = (grow: number, foot = 0) =>
    `M${x0 - grow} ${w.sill - foot} L${x0 - grow + 0.6} ${w.spring} C${x0 - grow + 1} ${w.spring - 26 - grow} ${w.x - 22} ${w.top - grow} ${w.x + 1} ${w.top - grow} C${w.x + 25} ${w.top + 1 - grow} ${x1 + grow} ${w.spring - 24 - grow} ${x1 + grow - 0.4} ${w.spring} L${x1 + grow} ${w.sill - foot} Z`;

  cut("cream", 0, arch(8), { t: 4, holes: arch(0, 2) });
  cut("cream-deep", 4, arch(10.5), { t: 1.4, holes: arch(6.5, 2) });
  // A key block at the crown of the arch, cut a little askew.
  cut("chili", 5, poly([[w.x - 4, w.top - 12], [w.x + 7, w.top - 11], [w.x + 4, w.top + 1], [w.x - 1.5, w.top]], { seed: 5, wander: 0.3 }), { t: 2 });
  // The glazing bars, one sheet behind the other.
  cut("cream", -1, slab(w.x - 3, w.top + 2, w.x + 0.6, w.sill, 81, 0, 0.3), { t: 1.6 });
  cut("cream", -0.4, slab(x0 + 1, w.spring + 6, x1 - 1, w.spring + 9.4, 82, 0, 0.3), { t: 1.6 });
  // The sill on its two brackets, and a boat folded from a scrap of the same card.
  cut("cream", 0, slab(x0 - 13, w.sill - 1, x1 + 12, w.sill + 7, 85, 1.6), { t: 16 });
  for (const [bx, lean] of [
    [x0 + 6, 1],
    [x1 - 8, -1],
  ]) {
    cut("cream-deep", 0.4, `M${bx - 7} ${w.sill + 7} L${bx + 7} ${w.sill + 7} Q${bx + lean * 2} ${w.sill + 11} ${bx + lean * 4} ${w.sill + 21} Q${bx - 1} ${w.sill + 14} ${bx - 7} ${w.sill + 7} Z`, { t: 6 });
  }
  const bx = w.x + w.width * 0.24;
  cut("cream", 11, `M${bx - 13} ${w.sill - 10} L${bx - 4} ${w.sill - 8.6} L${bx + 14} ${w.sill - 11} L${bx + 7} ${w.sill - 1} L${bx - 7} ${w.sill - 1.4} Z`, { t: 3, fold: { a: [bx, w.sill - 14], b: [bx + 1, w.sill], angle: 0.5 } });
  cut("chili", 12, `M${bx - 1} ${w.sill - 24} L${bx + 7} ${w.sill - 10} L${bx - 7} ${w.sill - 9} Z`, { t: 1.2 });
  cut("cream-deep", 10, `M${bx} ${w.sill - 21} L${bx + 1.5} ${w.sill - 9} L${bx - 1} ${w.sill - 9} Z`, { t: 1.2 });

  // The shutters, each with three louvres cut through and a shape of its own.
  for (const [name, sign] of [
    ["shutterLeft", -1],
    ["shutterRight", 1],
  ] as const) {
    const edge = w.x + sign * (w.width / 2);
    hinges[name] = {
      parent: on,
      at: [edge, 0, 5],
      axis: "y",
      folded: 0,
      rest: sign * 128 * DEGREE,
      move: name,
      appears: "wallMid",
    };
    const shut = cutter(cards, "window", name);
    const at = (far: number) => edge - sign * far;
    const half = w.width / 2 - 0.6;
    const leaf = `M${at(0)} ${w.sill - 1} L${at(0.4)} ${w.spring} C${at(1)} ${w.spring - 25} ${at(half - 22)} ${w.top + 1} ${at(half)} ${w.top + 1.4} L${at(half + 0.3)} ${w.sill - 1.4} Z`;
    const louvres = [0, 1, 2]
      .map((i) => {
        const y = w.sill - 14 - i * 9.5;
        return `M${at(8)} ${y} L${at(half - 8)} ${y - 1.2 - i * 0.2} L${at(half - 9)} ${y - 4.4} L${at(9)} ${y - 3.6} Z`;
      })
      .join(" ");
    // Never two shapes side by side at one height, which would look back like a pair of eyes.
    const hole =
      sign < 0
        ? // A crescent, high up.
          `M${at(27)} ${w.spring - 22} C${at(14)} ${w.spring - 20} ${at(12)} ${w.spring + 1} ${at(29)} ${w.spring + 3} C${at(21)} ${w.spring - 4} ${at(19)} ${w.spring - 14} ${at(27)} ${w.spring - 22} Z`
        : // Three stars trailing down, no two of a size.
          `${sparkle(at(29), w.spring - 11, 4.2, 94)} ${sparkle(at(21), w.spring + 1, 2.6, 95)} ${sparkle(at(30), w.spring + 10, 1.9, 96)}`;
    shut("pandan", 5, leaf, { t: 3, holes: `${louvres} ${hole}` });
    shut("pandan-deep", 8, slab(Math.min(at(3), at(half - 3)), w.spring + 14, Math.max(at(3), at(half - 3)), w.spring + 19, 90, 1, 0.4), { t: 1.2 });
    for (const y of [w.sill - 18, w.spring - 2]) {
      shut("kraft", 8, poly([[at(-2), y], [at(11), y + 1], [at(14), y + 4], [at(11), y + 7], [at(-2), y + 6]], { seed: 92, wander: 0.2 }), { t: 1.2 });
      shut("kraft-deep", 9.4, oval(at(9), y + 3.8, 1.3, 1.3, 93, 5), { t: 0.8 });
    }
  }
}

// ——— Outside: the sky sheets, the hills, the clouds, the moon ———

/** A ridge through the points given, filled down to `foot`. */
function ridge(points: Corner[], foot: number): string {
  const n = (value: number) => +value.toFixed(1);
  let d = `M${points[0][0]} ${foot} L${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    d += ` Q${x} ${y} ${n((x + points[i + 1][0]) / 2)} ${n((y + points[i + 1][1]) / 2)}`;
  }
  const last = points.at(-1)!;
  return `${d} L${last[0]} ${last[1]} L${last[0]} ${foot} Z`;
}

/**
 * A house at the end of the path, small as it is far: walls, a roof folded over them, a
 * door, a chimney with its curl of smoke, and one window that a lamp stands behind by night.
 */
function house(cut: ReturnType<typeof cutter>, x: number, y: number) {
  cut("kraft-deep", -16.6, slab(x + 3.4, y - 17, x + 6.6, y - 9, 150, 0, 0.1), { t: 1 });
  cut("cream", -16, `M${x - 8} ${y + 4} L${x - 7.6} ${y - 9} L${x + 0.2} ${y - 14} L${x + 8} ${y - 8.6} L${x + 8.4} ${y + 4} Z`, { t: 1.8 });
  cut("chili", -14.2, `M${x - 10.6} ${y - 7.6} L${x + 0.1} ${y - 17.4} L${x + 10.8} ${y - 7} L${x + 8.6} ${y - 5.6} L${x + 0.2} ${y - 13} L${x - 8.4} ${y - 5.8} Z`, { t: 1.4 });
  cut("chili-deep", -13, `M${x - 4.4} ${y + 3.6} L${x - 4.2} ${y - 3.4} Q${x - 2} ${y - 6} ${x + 0.2} ${y - 3.2} L${x + 0.4} ${y + 3.6} Z`, { t: 0.6 });
  cut("kraft-deep", -14.2, slab(x + 2.2, y - 6, x + 6.8, y - 1.2, 151, 0.6, 0.1), { t: 0.4 });
  cut("corn", -13.7, slab(x + 2.8, y - 5.4, x + 6.2, y - 1.8, 152, 0.4, 0.1), { t: 0.5, glow: 1, order: 0.55 });
  cut("cream", -17, `M${x + 4.6} ${y - 18.4} C${x + 2} ${y - 21} ${x + 5} ${y - 24.4} ${x + 7.4} ${y - 22.6} C${x + 7.6} ${y - 26.6} ${x + 13.6} ${y - 26.4} ${x + 13} ${y - 22.4} C${x + 16} ${y - 22} ${x + 14.6} ${y - 18.8} ${x + 12.4} ${y - 19.6} C${x + 10.6} ${y - 17.4} ${x + 7} ${y - 18.2} ${x + 7.4} ${y - 20} C${x + 6.4} ${y - 18.6} ${x + 5.4} ${y - 18} ${x + 4.6} ${y - 18.4} Z`, { t: 0.5, small: true });
}

/** A cloud: a flat-bottomed heap of bumps, none the size of the next. */
function cloud(x: number, y: number, width: number, height: number, seed: number): string {
  const random = seeded(seed);
  const n = (value: number) => +value.toFixed(1);
  const bumps = 4;
  let d = `M${n(x - width / 2)} ${n(y)}`;
  let from = x - width / 2;
  for (let i = 0; i < bumps; i++) {
    const to = i === bumps - 1 ? x + width / 2 : from + (width / bumps) * (0.75 + random() * 0.5);
    const rise = height * (i === 1 || i === 2 ? 1.25 : 0.75) * (0.8 + random() * 0.45);
    const edge = y - height * (i === bumps - 1 ? 0 : 0.34 + random() * 0.2);
    d += ` C${n(from - 3 + random() * 3)} ${n(y - rise * 1.1)} ${n(to + random() * 4)} ${n(y - rise * 1.25)} ${n(to)} ${n(edge)}`;
    from = to;
  }
  return `${d} Q${n(x + width * 0.2)} ${n(y + 3.6)} ${n(x - width / 2)} ${n(y)} Z`;
}

function outside(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { window: w } = layout;
  const reach = w.width / 2 + 40;
  const [x0, x1] = [w.x - reach, w.x + reach];
  const tall = w.sill - w.top;
  const [low, high] = [w.sill + 40, w.top - 40];
  hinges.outside = { at: [0, 0, 0], axis: "x", folded: 0, rest: 0, drop: [0, 170, 0], move: "outside", appears: "outside" };
  const up = { axis: "x", folded: 0, rest: 0, drop: [0, tall + 100, 0], move: "outside", appears: "outside" } as const;
  hinges.daySky = { ...up, at: [0, 0, 0], drop: [0, tall + 100, 0], byNight: [0, tall + 100, 0] };
  hinges.nightSky = { ...up, at: [0, 0, 0], drop: [0, tall + 100, 0] };

  const sky = cutter(cards, "sky", "daySky");
  sky("sky", -34, slab(x0, high, x1, low, 101), { t: 2 });
  // The sun, two discs on a wheel of rays, no ray the length of another.
  const [sunX, sunY] = [w.x + 17, w.top + 24];
  const turns = seeded(108);
  const rays = Array.from({ length: 11 }, (_, i) => {
    const turn = ((i + turns() * 0.4) / 11) * 2 * PI;
    const far = 12.5 + turns() * 3.5;
    const at = (a: number, r: number) => `${(sunX + Math.sin(a) * r).toFixed(1)} ${(sunY - Math.cos(a) * r).toFixed(1)}`;
    return `M${at(turn - 0.2, 7)} Q${at(turn - 0.08, far - 2)} ${at(turn, far)} Q${at(turn + 0.14, far - 3)} ${at(turn + 0.2, 7)} Z`;
  }).join(" ");
  sky("corn-deep", -32, rays, { t: 0.7 });
  sky("corn", -31.3, oval(sunX, sunY, 8, 8, 109, 11), { t: 1 });
  sky("cream", -30.2, `M${sunX - 4.6} ${sunY - 0.8} C${sunX - 4} ${sunY - 4.6} ${sunX - 0.6} ${sunY - 5.8} ${sunX + 1.6} ${sunY - 5} C${sunX - 1.6} ${sunY - 4.2} ${sunX - 3.4} ${sunY - 3} ${sunX - 4.6} ${sunY - 0.8} Z`, { t: 0.3 });
  sky("cream", -31.4, cloud(w.x + 18, w.top + 44, 34, 9, 102), { t: 0.6 });
  sky("cream-deep", -31.8, cloud(w.x - 23.6, w.top + 68, 24, 6, 107), { t: 0.5 });
  sky("wall-lit", -31.4, cloud(w.x - 26, w.top + 66, 26, 7, 103), { t: 0.6 });
  // Two birds, each a scrap folded down its middle, far off and not alike.
  for (const [bx, by, size, lean] of [
    [w.x - 16, w.top + 18, 1, 0.8],
    [w.x - 7, w.top + 25, 0.66, -0.4],
  ]) {
    sky("ink", -30.6, `M${bx - 6 * size} ${by - 2 * size + lean} Q${bx - 2.4 * size} ${by - 4 * size} ${bx} ${by} Q${bx + 2.2 * size} ${by - 4.4 * size} ${bx + 6.4 * size} ${by - 2.6 * size - lean} Q${bx + 2.6 * size} ${by - 2.4 * size} ${bx} ${by + 1.8 * size} Q${bx - 2.6 * size} ${by - 2 * size} ${bx - 6 * size} ${by - 2 * size + lean} Z`, { t: 0.4, small: true });
  }

  const night = cutter(cards, "sky", "nightSky");
  night("night", -40, slab(x0, high, x1, low, 104), { t: 2 });
  // Holes punched in the night sheet, a light behind them: [across, down, size].
  const random = seeded(105);
  for (const [u, v, size] of [
    [-0.34, 0.12, 2.6],
    [-0.12, 0.3, 1.7],
    [0.06, 0.08, 2.1],
    [0.34, 0.22, 1.5],
    [-0.3, 0.46, 1.4],
    [0.2, 0.4, 2.4],
    [0.4, 0.04, 1.8],
    [-0.02, 0.52, 1.3],
  ]) {
    const x = w.x + u * w.width;
    const y = w.top + v * tall;
    const points = Array.from({ length: 5 }, (_, i) => {
      const angle = (i / 5) * 2 * PI + random() * 0.8;
      const far = size * (i % 2 ? 0.75 : 1.25);
      return [x + Math.cos(angle) * far, y + Math.sin(angle) * far] as Corner;
    });
    night("corn", -37.8, poly(points, { seed: 106, wander: 0.1 }), { t: 0.4, glow: 1, order: 0.55 });
  }

  const hill = cutter(cards, "outside", "outside");
  const sill = w.sill;
  hill(
    "hill-far",
    -28,
    ridge([[x0, sill - 44], [w.x - 48, sill - 66], [w.x - 24, sill - 50], [w.x + 4, sill - 74], [w.x + 30, sill - 46], [x1, sill - 62]], low),
    { t: 2.4 },
  );
  hill(
    "pandan-lit",
    -20,
    ridge([[x0, sill - 52], [w.x - 34, sill - 46], [w.x - 8, sill - 26], [w.x + 24, sill - 48], [w.x + 46, sill - 40], [x1, sill - 30]], low),
    { t: 2.4 },
  );
  // A tree of two slotted cards on the middle hill, and a smaller one behind it.
  for (const [tx, ty, size, z] of [
    [w.x + 25, sill - 44, 1, -16],
    [w.x + 36, sill - 40, 0.66, -18],
  ]) {
    hill("kraft-deep", z, slab(tx - 1.4 * size, ty - 6 * size, tx + 1.6 * size, ty + 4, 110, 0, 0.2), { t: 1 });
    hill("pandan-deep", z + 0.6, `M${tx - 9 * size} ${ty - 5 * size} Q${tx - 3 * size} ${ty - 17 * size} ${tx + size} ${ty - 30 * size} Q${tx + 4 * size} ${ty - 16 * size} ${tx + 9.6 * size} ${ty - 6 * size} Q${tx + size} ${ty - 8 * size} ${tx - 9 * size} ${ty - 5 * size} Z`, { t: 1.6 });
    hill("pandan", z + 2.4, `M${tx + 0.4 * size} ${ty - 27 * size} L${tx + 1.6 * size} ${ty - 8 * size} L${tx - 0.8 * size} ${ty - 8 * size} Z`, { t: 0.6 });
  }
  hill(
    "pandan-deep",
    -12,
    ridge([[x0, sill - 14], [w.x - 30, sill - 34], [w.x + 2, sill - 12], [w.x + 26, sill - 4], [x1, sill - 24]], low),
    { t: 2.4 },
  );
  // A path cut into the near hill shows the cream sheet under it.
  hill("floor", -9.4, `M${w.x - 30} ${sill + 6} C${w.x - 8} ${sill - 2} ${w.x + 4} ${sill - 8} ${w.x - 6} ${sill - 16} C${w.x - 14} ${sill - 22} ${w.x - 20} ${sill - 26} ${w.x - 21} ${sill - 36} L${w.x - 17} ${sill - 36} C${w.x - 15} ${sill - 27} ${w.x - 2} ${sill - 25} ${w.x + 3} ${sill - 16} C${w.x + 8} ${sill - 6} ${w.x - 2} ${sill} ${w.x - 10} ${sill + 6} Z`, { t: 0.8 });
  house(hill, w.x - 19, sill - 36);
  // Flowers cut small in the near grass, each on its stalk.
  for (const [fx, fy, size, paint] of [
    [w.x - 28, sill - 14, 1, "chili"],
    [w.x - 21, sill - 8, 0.7, "corn"],
    [w.x + 12, sill - 3, 0.8, "cream"],
    [w.x + 30, sill - 12, 1.1, "chili"],
    [w.x + 24, sill - 17, 0.6, "corn"],
  ] as const) {
    hill("pandan", -9.4, `M${fx - 0.5} ${fy} L${fx - 0.2} ${fy + 6 * size} L${fx + 0.8} ${fy + 6 * size} L${fx + 0.5} ${fy} Z`, { t: 0.5, small: true });
    hill(paint, -8.6, oval(fx, fy, 2.6 * size, 2.4 * size, 140 + Math.round(fx + fy), 5), { t: 0.7, small: true });
    hill(paint === "corn" ? "chili-deep" : "corn-deep", -7.8, oval(fx + 0.2, fy - 0.1, 0.9 * size, 0.9 * size, 141, 5), { t: 0.4, small: true });
  }
  for (const [gx, gy] of [
    [w.x + 20, sill - 6],
    [w.x - 36, sill - 24],
    [w.x + 37, sill - 11],
  ]) {
    hill("pandan", -9.4, `M${gx - 4} ${gy} L${gx - 3} ${gy - 7} L${gx - 0.6} ${gy - 2} L${gx + 1} ${gy - 9} L${gx + 2.4} ${gy - 1.6} L${gx + 5} ${gy - 6} L${gx + 4.6} ${gy + 0.4} Z`, { t: 0.8, small: true });
  }

  for (const [name, x, y, width, z] of [
    ["cloudNear", w.x - 17, w.top + 38, 40, -8],
    ["cloudFar", w.x + 19, w.top + 56, 28, -24],
  ] as const) {
    hinges[name] = {
      at: [x, w.top - 90, z],
      axis: "z",
      folded: 0,
      rest: 0,
      drop: [0, -150, 0],
      move: name,
      appears: name,
      sway: name,
    };
    const hung = cutter(cards, "clouds", name);
    hung("ink", z - 1, slab(x - 0.35, w.top - 90, x + 0.35, y - 6, 120, 0, 0), { t: 0.7 });
    hung("cream-deep", z, cloud(x + 2.4, y + 2.4, width, width * 0.28, 121 + width), { t: 1.6 });
    hung("cream", z + 2.4, cloud(x - 1, y, width * 0.88, width * 0.25, 123 + width), { t: 1.6 });
    // A curl cut into the front sheet, showing the one behind.
    hung("cream-deep", z + 4.2, `M${x - width * 0.18} ${y - 2} C${x - width * 0.3} ${y - 10} ${x - width * 0.02} ${y - 13} ${x} ${y - 6} C${x + 1} ${y - 3} ${x - 4} ${y - 2} ${x - 5} ${y - 5} C${x - 3} ${y - 4} ${x - 1.6} ${y - 5} ${x - 2.4} ${y - 7} C${x - 6} ${y - 11} ${x - width * 0.22} ${y - 8} ${x - width * 0.18} ${y - 2} Z`, { t: 0.5 });
    hung("chili", z + 4.2, oval(x, y - width * 0.22, 1.5, 1.5, 124, 5), { t: 0.6 });
  }

  const mx = w.x + 17;
  const my = w.top + 34;
  hinges.moon = {
    at: [mx, w.top - 90, -18],
    axis: "z",
    folded: 0,
    rest: 0,
    move: "outside",
    appears: "outside",
    drop: [0, 200, 0],
    sway: "moon",
    byDay: [0, -150, 0],
  };
  const moon = cutter(cards, "moon", "moon");
  moon("ink", -19, slab(mx - 0.35, w.top - 90, mx + 0.35, my - 13, 130, 0, 0), { t: 0.7 });
  moon("moon", -18, `M${mx - 2} ${my - 14} C${mx - 17} ${my - 11} ${mx - 19} ${my + 11} ${mx - 3} ${my + 15} C${mx + 5} ${my + 17} ${mx + 12} ${my + 12} ${mx + 14} ${my + 6} C${mx + 3} ${my + 11} ${mx - 8} ${my + 3} ${mx - 2} ${my - 14} Z`, { t: 2.4, glow: 0.85, order: 0.5 });
  moon("corn", -15.4, `M${mx - 4.5} ${my - 9} C${mx - 13} ${my - 4} ${mx - 13} ${my + 8} ${mx - 3} ${my + 11} C${mx - 9} ${my + 5} ${mx - 9} ${my - 3} ${mx - 4.5} ${my - 9} Z`, { t: 0.6, glow: 0.5, order: 0.5 });
  moon("cream-deep", -15.2, `${oval(mx - 8, my + 7, 2.2, 2, 131, 6)} ${oval(mx - 1, my + 11.4, 1.3, 1.2, 132, 5)} ${oval(mx - 9.6, my - 1, 1.1, 1.1, 133, 5)}`, { t: 0.5 });
}

// ——— The lamp on its thread ———

function lamp(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { x, bottom } = layout.lamp;
  const z = 112;
  const top = bottom - 36;
  hinges.lamp = {
    at: [x, top - 190, z],
    axis: "z",
    folded: 0,
    rest: 0,
    drop: [0, -640, 0],
    move: "lamp",
    appears: "lamp",
    sway: "lamp",
  };
  const cut = cutter(cards, "lamp", "lamp");
  cut("ink", z - 1, slab(x - 0.5, top - 700, x + 0.5, top - 5, 140, 0, 0), { t: 1 });
  cut("kraft", z - 0.6, oval(x, top - 40, 1.8, 2.6, 141, 6), { t: 1.6 });
  cut("chili", z, `M${x - 7} ${top - 6} Q${x} ${top - 9} ${x + 7.6} ${top - 5.6} L${x + 10} ${top + 1.6} L${x - 10.6} ${top + 1} Z`, { t: 4 });
  // Folded like a fan: each pleat catches the light or turns from it.
  const pleats = 8;
  for (let i = 0; i < pleats; i++) {
    const [a, b] = [i / pleats, (i + 1) / pleats];
    const at = (share: number, width: number) => x - width / 2 + share * width;
    const d = `M${at(a, 22)} ${top} L${at(b, 22)} ${top} L${at(b, 62)} ${bottom - (i % 2 ? 1.4 : 0)} L${at(a, 62)} ${bottom - (i % 2 ? 0 : 1.4)} Z`;
    cut(i % 2 ? "cream" : "cream-deep", z, d, {
      t: 1,
      glow: i % 2 ? 1 : 0.75,
      order: 0,
      fold: { a: [at((a + b) / 2, 22), top], b: [at((a + b) / 2, 62), bottom], angle: (i % 2 ? -1 : 1) * 0.5 },
    });
  }
  cut("chili", z + 3.4, scallops(x - 32, x + 32, bottom - 1, { drop: 3.4, count: 7, seed: 142, strip: 5 }), { t: 1.4 });
  let holes = "";
  for (let i = 0; i < 6; i++) holes += `${oval(x - 24 + i * 9.6, bottom - 9 + (i % 2) * 1.4, 1.6, 2.2, 143 + i, 5)} `;
  cut("corn", z + 6, holes.trim(), { t: 0.5, glow: 1, order: 0 });
  // A tassel: one strip of card, cut into a fringe.
  cut("ink", z, slab(x - 0.35, bottom, x + 0.35, bottom + 9, 144, 0, 0), { t: 0.7 });
  cut("corn-deep", z + 0.4, slab(x - 4, bottom + 8, x + 4, bottom + 13, 145, 1.6), { t: 3 });
  cut("corn", z, `M${x - 4} ${bottom + 12} L${x - 6} ${bottom + 27} L${x - 3.4} ${bottom + 25} L${x - 2.6} ${bottom + 30} L${x - 0.4} ${bottom + 24} L${x + 1} ${bottom + 29} L${x + 2.4} ${bottom + 24} L${x + 4.8} ${bottom + 26} L${x + 4} ${bottom + 12} Z`, { t: 1.2, glow: 0.3, order: 0 });
}

// ——— The rug, woven of strips ———

function rug(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { left, right, back, front } = layout.rug;
  const middle = (back + front) / 2;
  // It comes up through the floor folded in two.
  hinges.rug = { at: [0, 0, 0], axis: "x", folded: 0, rest: 0, drop: [0, 9, 0], move: "rug", appears: "rug" };
  // The near half comes folded over the far one, and opens toward the visitor.
  hinges.rugNear = { parent: "rug", at: [0, -7, middle], axis: "x", folded: -PI * 0.995, rest: 0, move: "rug", appears: "rug" };

  const random = seeded(150);
  for (const [hinge, z0, z1, seed] of [
    ["rug", back, middle, 151],
    ["rugNear", middle, front, 152],
  ] as const) {
    const cut = cutter(cards, "rug", hinge);
    const near = hinge === "rugNear";
    cut("pandan-deep", 1.4, slab(left, z0, right, z1, seed, 7, 0.9), { plane: "floor", t: 2.4 });
    cut("corn", 3.8, slab(left + 6, near ? z0 : z0 + 5, right - 6, near ? z1 - 5 : z1, seed + 2, 4, 0.7), { plane: "floor", t: 0.8 });
    // Warp laid across and weft laid over it: a paper weave, no two bands or strips alike.
    let zz = near ? z0 + 1 : z0 + 8;
    for (const [band, share] of (near ? [0.44, 0.56] : [0.6, 0.4]).entries()) {
      const deep = (z1 - z0 - 10) * share;
      const tone: Paint = (band + (near ? 1 : 0)) % 2 ? "cream" : "pandan-lit";
      cut(tone, 4.6, slab(left + 10, zz + 1.4, right - 10, zz + deep - 1.6, seed + 3 + band, 1, 0.9), { plane: "floor", t: 0.7 });
      const weave: Record<"chili" | "chili-deep" | "corn-deep", string> = { chili: "", "chili-deep": "", "corn-deep": "" };
      for (let x = left + 14 + random() * 8; x < right - 26; ) {
        const width = 4 + random() * 11;
        const pick = random();
        const paint = pick < 0.55 ? "chili" : pick < 0.78 ? "chili-deep" : "corn-deep";
        weave[paint] += `${slab(x, zz + 0.2, x + width, zz + deep - 0.4, seed + Math.round(x), 0, 0.7)} `;
        x += width + 7 + random() * 15;
      }
      for (const [paint, d] of Object.entries(weave)) {
        if (d) cut(paint as Paint, 5.3, d.trim(), { plane: "floor", t: 0.7 });
      }
      zz += deep;
    }
    // Under the near half, which shows while it is folded over: the strips' ends, tucked and stitched.
    if (near) {
      for (const [zat, seed_] of [[z0 + 13, 160], [z1 - 17, 161]] as const) {
        cut("corn", 0.6, slab(left + 14, zat, right - 18, zat + 5, seed_, 1, 0.9), { plane: "floor", t: 0.8 });
      }
      let stitches = "";
      for (let x = left + 24 + random() * 6; x < right - 30; x += 15 + random() * 12) {
        stitches += `${slab(x, middle + 22, x + 3.4 + random() * 3, middle + 36, seed + Math.round(x) + 3, 0, 0.6)} `;
      }
      cut("cream", 0.6, stitches.trim(), { plane: "floor", t: 0.8 });
    }
    // Fringe cut into both ends, no two strips the same.
    for (const [from, sign] of [
      [left, -1],
      [right, 1],
    ]) {
      let fringe = "";
      for (let zz = z0 + 4; zz < z1 - 5; zz += 7.4) {
        const long = 7 + random() * 6;
        const lean = (random() - 0.5) * 3;
        fringe += `M${from - sign} ${zz} L${(from + sign * long).toFixed(1)} ${(zz + lean).toFixed(1)} L${(from + sign * (long - 1.4)).toFixed(1)} ${(zz + lean + 3).toFixed(1)} L${from - sign} ${zz + 4} Z `;
      }
      cut("corn-deep", 1.6, fringe.trim(), { plane: "floor", t: 0.8 });
    }
  }
}

// ——— The tall plant: cut leaves, each creased along its rib ———

type Leaf = { x: number; y: number; lean: number; length: number; width: number; seed: number };

/** One half of a leaf, deeply slit, `side` −1 left of the rib or 1 right of it. */
function halfLeaf({ x, y, lean, length, width, seed }: Leaf, side: -1 | 1): string {
  const random = seeded(seed + side * 3);
  const at = (u: number, v: number) => {
    const along = u * length;
    const across = side * v * width;
    const jitter = (random() - 0.5) * 1.4;
    return `${(x + along * Math.sin(lean) + across * Math.cos(lean) + jitter * (v ? 1 : 0)).toFixed(1)} ${(y - along * Math.cos(lean) + across * Math.sin(lean)).toFixed(1)}`;
  };
  const one = 0.36 + random() * 0.08;
  const two = 0.64 + random() * 0.07;
  return (
    `M${at(0, 0)} C${at(-0.1, 0.5)} ${at(0.08, 1.06)} ${at(one - 0.08, 0.98)}` +
    ` Q${at(one - 0.01, 0.9)} ${at(one, 0.66)} L${at(one - 0.05, 0.3)} L${at(one + 0.05, 0.62)}` +
    ` Q${at(one + 0.08, 1.02)} ${at(two - 0.07, 0.86)} Q${at(two, 0.72)} ${at(two + 0.01, 0.54)} L${at(two - 0.04, 0.24)} L${at(two + 0.07, 0.5)}` +
    ` C${at(two + 0.14, 0.76)} ${at(0.93, 0.46)} ${at(1.05, 0)} Z`
  );
}

function plant(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { x, z, scale: k } = layout.plant;
  const n = (value: number) => +value.toFixed(1);
  const px = (dx: number) => n(x + dx * k);
  const py = (dy: number) => n(dy * k);
  const mouth = 52;
  hinges.pot = { at: [x, 0, z], axis: "x", folded: -PI / 2, rest: 0, drop: SUNK, move: "pot", appears: "pot" };
  const pot = cutter(cards, "plant", "pot");
  // Three faces folded from one strip, and a rim turned over at the head.
  const faces: [number, number, number, number, Paint, number][] = [
    [-27, -11, -19, -8, "chili-deep", -0.6],
    [-11, 12, -8, 9, "chili", 0],
    [12, 27.6, 9, 19.6, "chili-deep", 0.6],
  ];
  for (const [t0, t1, b0, b1, paint, angle] of faces) {
    pot(paint, z, `M${px(t0)} ${py(-mouth)} L${px(t1)} ${py(-mouth)} L${px(b1)} ${py(0)} L${px(b0)} ${py(0)} Z`, {
      t: 3,
      fold: angle ? { a: [px(angle < 0 ? t1 : t0), py(-mouth)], b: [px(angle < 0 ? b1 : b0), py(0)], angle } : undefined,
    });
  }
  pot("chili", z + 3, scallops(px(-31), px(31), py(-48), { drop: 3.4 * k, count: 8, seed: 160, strip: 10 * k }), { t: 3 });
  pot("cream", z + 3.4, `M${px(-20)} ${py(-24)} L${px(-13)} ${py(-31)} L${px(-7)} ${py(-23)} L${px(1)} ${py(-32)} L${px(8)} ${py(-23)} L${px(15)} ${py(-30)} L${px(21)} ${py(-23)} L${px(20)} ${py(-19)} L${px(15)} ${py(-24)} L${px(8)} ${py(-17)} L${px(1)} ${py(-26)} L${px(-7)} ${py(-17)} L${px(-13)} ${py(-25)} L${px(-19)} ${py(-19)} Z`, { t: 0.8 });

  type Stem = [leaf: [dx: number, dy: number, lean: number, length: number, width: number], bend: [number, number], paint: Paint, dz: number];
  const sides: [string, GroupName, Stem[]][] = [
    [
      "frondsLeft",
      "frondsLeft",
      [
        [[-20, -100, -0.95, 46, 27], [-4, -88], "pandan", 6],
        [[-10, -138, -0.42, 44, 24], [-12, -100], "pandan-deep", -5],
        [[-26, -62, -1.62, 36, 19], [-14, -68], "pandan-lit", 12],
      ],
    ],
    [
      "frondsRight",
      "frondsRight",
      [
        [[4, -150, 0.08, 48, 26], [-6, -110], "pandan", 1],
        [[20, -112, 0.8, 47, 28], [4, -96], "pandan", 9],
        [[16, -78, 1.5, 34, 20], [8, -70], "pandan-deep", -8],
      ],
    ],
  ];
  let seed = 170;
  for (const [hinge, move, stems] of sides) {
    const sign = hinge === "frondsLeft" ? -1 : 1;
    hinges[hinge] = {
      parent: "pot",
      at: [x, py(-mouth), z],
      axis: "z",
      folded: sign * 0.85,
      rest: 0,
      move,
      appears: "pot",
      sway: "fronds",
    };
    const cut = cutter(cards, "plant", hinge);
    for (const [[dx, dy, lean, length, width], [bx, by], paint, dz] of stems) {
      const leaf = { x: px(dx), y: py(dy), lean, length: length * k, width: width * k, seed: (seed += 5) };
      const root = sign * 4;
      cut("pandan-deep", z - 2 + dz, `M${px(root - 1.8)} ${py(-mouth + 6)} Q${px(bx - 1.6)} ${py(by)} ${px(dx - 0.6)} ${py(dy)} Q${px(bx + 1.8)} ${py(by + 2)} ${px(root + 2)} ${py(-mouth + 6)} Z`, { t: 1.6 });
      const lit: Paint = paint === "pandan-deep" ? "pandan" : "pandan-lit";
      const dark: Paint = paint === "pandan-lit" ? "pandan" : paint === "pandan" ? "pandan" : "pandan-deep";
      const tip: Corner = [n(leaf.x + Math.sin(lean) * leaf.length), n(leaf.y - Math.cos(lean) * leaf.length)];
      const rib = { a: [leaf.x, leaf.y] as Corner, b: tip };
      cut(paint === "pandan-lit" ? paint : lit, z + dz, halfLeaf(leaf, -1), { t: 1.6, fold: { ...rib, angle: 0.42 } });
      cut(dark, z + dz, halfLeaf(leaf, 1), { t: 1.6, fold: { ...rib, angle: -0.42 } });
      const [ex, ey] = [leaf.x + Math.sin(lean) * leaf.length * 0.86, leaf.y - Math.cos(lean) * leaf.length * 0.86];
      cut("pandan-deep", z + dz + 2, `M${leaf.x - 0.9} ${leaf.y} L${n(ex)} ${n(ey)} L${leaf.x + 0.9} ${leaf.y} Z`, { t: 0.6 });
    }
  }
  // A new leaf, still rolled.
  const roll = cutter(cards, "plant", "frondsRight");
  roll("pandan-lit", z + 14, `M${px(2)} ${py(-mouth)} C${px(6)} ${py(-84)} ${px(20)} ${py(-90)} ${px(25)} ${py(-82)} C${px(29)} ${py(-74)} ${px(20)} ${py(-69)} ${px(17)} ${py(-74)} C${px(15)} ${py(-78)} ${px(19)} ${py(-81)} ${px(21)} ${py(-78)} C${px(20)} ${py(-86)} ${px(9)} ${py(-80)} ${px(6)} ${py(-mouth)} Z`, { t: 2 });
}

// ——— A cactus of two slotted cards, in flower ———

function cactus(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const { x, z, scale: k } = layout.cactus;
  const px = (dx: number) => +(x + dx * k).toFixed(1);
  const py = (dy: number) => +(dy * k).toFixed(1);
  hinges.cactus = { at: [x, 0, z], axis: "x", folded: -PI / 2, rest: 0, drop: SUNK, move: "cactus", appears: "cactus" };
  const cut = cutter(cards, "cactus", "cactus");

  cut("corn-deep", z - 1, `M${px(-19)} ${py(-27)} L${px(-3)} ${py(-27)} L${px(-2)} 0 L${px(-13)} 0 Z`, { t: 3, fold: { a: [px(-3), py(-27)], b: [px(-2), 0], angle: -0.55 } });
  cut("corn", z - 1, `M${px(-3)} ${py(-27)} L${px(19.5)} ${py(-27)} L${px(14)} 0 L${px(-2)} 0 Z`, { t: 3 });
  cut("cream", z + 2.6, slab(px(-22), py(-33), px(22), py(-25), 180, 1.5 * k), { t: 3 });
  cut("chili", z + 6, `M${px(-12)} ${py(-14)} Q${px(-6)} ${py(-19)} ${px(0)} ${py(-13)} Q${px(6)} ${py(-8)} ${px(13)} ${py(-15)} L${px(12.4)} ${py(-11)} Q${px(6)} ${py(-4)} ${px(-0.4)} ${py(-9)} Q${px(-6)} ${py(-15)} ${px(-11.6)} ${py(-10)} Z`, { t: 0.7 });

  // The body, with an arm raised on the left and a shorter one low on the right.
  cut(
    "pandan",
    z,
    `M${px(-8)} ${py(-30)} L${px(-8.6)} ${py(-50)} C${px(-17)} ${py(-49)} ${px(-27)} ${py(-52)} ${px(-26)} ${py(-66)} C${px(-26.4)} ${py(-76)} ${px(-16)} ${py(-76)} ${px(-16.6)} ${py(-66)} C${px(-17)} ${py(-60)} ${px(-13)} ${py(-60)} ${px(-9)} ${py(-60)} L${px(-9.6)} ${py(-84)} C${px(-10)} ${py(-100)} ${px(9)} ${py(-101)} ${px(9.6)} ${py(-85)} L${px(9)} ${py(-52)} C${px(12)} ${py(-52)} ${px(15)} ${py(-53)} ${px(15.4)} ${py(-60)} C${px(16)} ${py(-68)} ${px(25)} ${py(-66)} ${px(24)} ${py(-57)} C${px(23)} ${py(-45)} ${px(17)} ${py(-41)} ${px(8.6)} ${py(-41.4)} L${px(8)} ${py(-30)} Z`,
    { t: 3 },
  );
  // The second card, slotted through the first and seen nearly edge on.
  cut(
    "pandan-deep",
    z,
    `M${px(-7)} ${py(-31)} C${px(-9)} ${py(-60)} ${px(-7)} ${py(-96)} ${px(1)} ${py(-97)} C${px(8)} ${py(-96)} ${px(9)} ${py(-58)} ${px(7)} ${py(-31)} Z`,
    { t: 2, turn: { x: px(0), angle: 66 * DEGREE } },
  );
  cut("pandan-deep", z + 3, slab(px(-0.8), py(-64), px(0.9), py(-32), 181, 0, 0.1), { t: 0.5 });
  // Spines: small notches cut and bent out, catching the light.
  let spines = "";
  for (const [dx, dy] of [
    [-5, -84],
    [4, -74],
    [-4, -44],
    [5, -88],
    [-21, -68],
    [20, -57],
    [5, -47],
    [-6, -66],
  ]) {
    spines += `M${px(dx - 2.4)} ${py(dy)} L${px(dx)} ${py(dy - 1.4)} L${px(dx + 2.4)} ${py(dy - 0.2)} L${px(dx)} ${py(dy + 2)} Z `;
  }
  cut("pandan-lit", z + 3, spines.trim(), { t: 1 });
  // Its flower, five petals round a heart.
  const [fx, fy] = [-21.5, -76];
  let petals = "";
  for (const [turn, far] of [
    [-1.3, 8],
    [-0.4, 9.4],
    [0.5, 8.6],
    [1.45, 7.4],
    [2.7, 6],
  ]) {
    const at = (a: number, r: number) => `${px(fx + Math.sin(a) * r)} ${py(fy - Math.cos(a) * r)}`;
    petals += `M${at(0, 0)} C${at(turn - 0.75, far)} ${at(turn - 0.2, far * 1.3)} ${at(turn, far)} C${at(turn + 0.25, far * 1.3)} ${at(turn + 0.75, far * 0.9)} ${at(0, 0)} Z `;
  }
  cut("chili", z + 4.6, petals.trim(), { t: 1 });
  cut("corn", z + 6, oval(px(fx + 0.4), py(fy - 1), 2.8 * k, 2.6 * k, 182, 6), { t: 1 });
}

// ——— The ladder: two rails slotted for their rungs, hooked over the shelf ———

function ladder(layout: Layout, cards: Card[], hinges: Record<string, Hinge>) {
  const half = layout.half;
  const z = 104;
  const top = 232;
  hinges.ladder = { at: [half + 34, 0, z], axis: "x", folded: PI / 2, rest: -4.4 * DEGREE, drop: SUNK, move: "ladder", appears: "ladder" };
  const cut = cutter(cards, "ladder", "ladder");
  const { head, foot, tab } = layout.ladder;
  const rail = [0, 1].map((side) => ({ head: half + head[side], foot: half + foot[side] }));
  const along = (side: number, share: number) => rail[side].foot + (rail[side].head - rail[side].foot) * share;
  rail.forEach(({ head, foot }, side) => {
    const lean = side ? 1 : -1;
    cut("corn", z + 2, `M${foot - 4} 0 Q${(foot + head) / 2 - 4 + lean} ${-top / 2} ${head - 3.6} ${-top} Q${head + 0.4} ${-top - 5} ${head + 4.4} ${-top - 0.6} Q${(foot + head) / 2 + 4.6 + lean} ${-top / 2} ${foot + 4.4} -0.4 Z`, { t: 4 });
    // The hook: a tongue of the rail turned over the shelf's head.
    cut("corn-deep", z - 6, `M${head - 4} ${-top + 2} C${head - 4} ${-top - 15} ${head + 9} ${-top - 16} ${head + 9} ${-top - 3} L${head + 5} ${-top - 2.6} C${head + 5} ${-top - 10} ${head + 2} ${-top - 9} ${head + 2} ${-top + 1} Z`, { t: 4 });
    cut("kraft", z + 1, `M${foot - 8} 2 L${foot - 5} -6.4 L${foot + 5.6} -6.8 L${foot + 8} 2 Z`, { t: 7 });
  });
  // Rungs, pushed through slots so that their tabs show beyond the rails.
  [0.1, 0.25, 0.41, 0.565, 0.72, 0.875].forEach((share, i) => {
    const [x0, x1] = [along(0, share), along(1, share)];
    const y = -top * share;
    const skew = i === 3 ? 2.6 : (i % 2) * 0.7;
    cut("corn-deep", z, slab(x0 - tab, y - 3.2 + skew / 2, x1 + tab, y + 3.2 - skew / 2, 190 + i, 1.4, 0.4), { t: 3 });
    for (const [x, end] of [
      [x0, -1],
      [x1, 1],
    ]) {
      cut("kraft-deep", z + 6, slab(x - 1, y - 4 + skew * end * 0.4, x + 1, y + 4 + skew * end * 0.4, 200 + i, 0.6, 0.1), { t: 0.5 });
      // The peg through the tab, outside the rail.
      cut("corn", z + 6.4, slab(x + end * Math.min(4.4, tab - 1.6) - 1.6, y - 4.6 + skew * end * 0.3, x + end * Math.min(4.4, tab - 1.6) + 1.6, y + 4.6 + skew * end * 0.3, 210 + i, 1.2, 0.2), { t: 1 });
    }
  });
}

// ——— The shelf ———


function shelf(layout: Layout, cards: Card[], hinges: Record<string, Hinge>): Row[] {
  const half = layout.half;
  hinges.shelf = { at: [0, 0, BACK], axis: "x", folded: PI / 2, rest: 0, drop: SUNK, move: "shelf", appears: "shelf" };
  const cut = cutter(cards, "shelf", "shelf");

  // Two niches in the back: a cream liner cut through to a deep sheet of plum.
  const niche = (top: number, bottom: number, seed: number) =>
    slab(-half + 23, top, half - 23, bottom, seed, 9, 0.8);
  cut("plum", BACK - 1, slab(-half + 12, -216, half - 12, -12, 220), { t: 2 });
  cut("cream-deep", BACK + 2, slab(-half + 12, -216, half - 12, -12, 221), {
    t: 3,
    holes: `${niche(-198, -130, 222)} ${niche(-103, -35, 223)}`,
  });
  // Shapes punched in the deep sheet, a light behind them by night: [across, down, size, kind].
  const punched: [number, number, number, number][] = [
    [-0.72, -184, 4.2, 0],
    [-0.57, -168, 2.2, 1],
    [-0.08, -188, 2.6, 1],
    [0.36, -176, 3.6, 2],
    [0.62, -188, 2, 1],
    [-0.4, -88, 3.2, 2],
    [0.12, -74, 2.2, 1],
    [0.54, -90, 4.4, 0],
    [0.7, -68, 2, 1],
  ];
  punched.forEach(([u, y, size, kind], i) => {
    const x = u * half;
    const d =
      kind === 0
        ? // A sliver of moon.
          `M${x} ${y - size} C${x - size * 1.5} ${y - size * 0.6} ${x - size * 1.4} ${y + size} ${x + size * 0.4} ${y + size} C${x - size * 0.5} ${y + size * 0.4} ${x - size * 0.6} ${y - size * 0.5} ${x} ${y - size} Z`
        : kind === 1
          ? sparkle(x, y, size, 224 + i)
          : oval(x, y, size, size * 0.9, 224 + i, 7);
    cut("corn", BACK + 1.2, d, { t: 0.6, glow: 0.9, order: 0.45, small: kind === 1 });
  });

  // The uprights at the front, each with a profile of its own.
  const upright = (side: -1 | 1, waves: [number, number][]) => {
    const outer = side * half;
    const profile = waves.map(([y, off]) => `${outer + side * off} ${y}`);
    const [a, b, c, e] = profile;
    cut(
      "cream",
      FRONT - 2,
      `M${outer - side * 17} 0 L${outer - side * 2} 0 Q${a} ${b} Q${c} ${e} L${outer - side * 1} -222 Q${outer - side * 8} -227 ${outer - side * 17.4} -220 Z`,
      { t: 4, name: side < 0 ? "upright left" : "upright right" },
    );
    // A groove scored down it, and punched holes near its head.
    cut("cream-deep", FRONT + 2, slab(outer - side * 9, -196, outer - side * 7.4, -44, 230 + side, 0, 0.6), { t: 0.5 });
    cut("kraft-deep", FRONT + 2, `${oval(outer - side * 8, -207, 3.1, 3.3, 231, 7)}`, { t: 0.5 });
    cut("chili", FRONT + 2.6, oval(outer - side * 8.3, -206.6, 1.5, 1.5, 232, 5), { t: 0.6 });
    // Each board pushes a tab out through a slot here.
    for (const y of [-26, -121, -216]) {
      cut("kraft-deep", FRONT + 2.2, slab(outer - side * 4.6, y - 7, outer - side * 2, y + 7, 233, 1, 0.2), { t: 0.5 });
      cut("cream-deep", FRONT + 0.5, poly([[outer - side * 3, y - 4.4], [outer + side * 5, y - 3.8], [outer + side * 8, y - 0.4], [outer + side * 5.4, y + 4.2], [outer - side * 3, y + 4.6]], { seed: 234 + y, wander: 0.3 }), { t: 3 });
    }
  };
  upright(-1, [
    [-52, 3.4],
    [-96, 0.4],
    [-150, -1.6],
    [-190, 2.4],
  ]);
  upright(1, [
    [-34, -1],
    [-78, 2.8],
    [-132, 4],
    [-178, -0.6],
  ]);

  // The sides run back to the wall.
  for (const [side, seed] of [
    [-1, 240],
    [1, 241],
  ]) {
    cut("cream-deep", side * (half - 6) - 1.5, slab(BACK, -220, FRONT - 1, 0, seed, 2), { plane: "side", t: 3 });
  }

  // Three boards, each with a hem of scallops along its front edge.
  const boards = [
    { hinge: "boardTop", y: -220, seed: 250, count: Math.round(half / 8.5) },
    { hinge: "boardHigh", y: -125, seed: 251, count: Math.round(half / 9.6) },
    { hinge: "boardLow", y: -30, seed: 252, count: Math.round(half / 8.9) },
  ] as const;
  for (const { hinge, y, seed, count } of boards) {
    // A board is as deep as the shelf, so it does not turn on a crease, which would stand it
    // across the niches: it is pushed out from the back through its slots.
    const slot = { drop: [0, 0, BACK - FRONT - 4] as [number, number, number], move: hinge, appears: "shelf" as const };
    hinges[hinge] = { parent: "shelf", at: [0, y + 4, BACK], axis: "x", folded: 0, rest: 0, ...slot };
    const board = cutter(cards, "shelf", hinge);
    board("cream", BACK, slab(-half + 7, y, half - 7, y + 9, seed, 0.6, 0.4), { t: FRONT - BACK });
    // The hem stops at the board's top: any higher and it would cut off the foot of a book.
    board("chili", FRONT, scallops(-half + 14.5, half - 14.5, y + 9, { drop: 4.6, count, seed: seed + 3, strip: 8.5 }), { t: 2, glow: 0.4, order: 0.28 });
    board("corn", FRONT + 2, slab(-half + 19, y + 2.6, half - 19, y + 4.2, seed + 4, 0, 0.5), { t: 0.5, glow: 0.62, order: 0.28 });
  }

  // The plinth stands on two arches, not alike.
  const arch = half / 150;
  cut(
    "cream",
    FRONT - 5,
    `M${-half + 15} -22 L${half - 15} -22 L${half - 14.6} 0 L${62 * arch} 0 C${54 * arch} -17 ${22 * arch} -18 ${14 * arch} 0 L${-24 * arch} 0 C${-36 * arch} -20 ${-78 * arch} -17 ${-86 * arch} 0 L${-half + 14.6} 0 Z`,
    { t: 4 },
  );
  cut("chili-deep", FRONT - 1, slab(-half + 20, -18.6, half - 20, -16.4, 260, 0, 0.6), { t: 0.5 });

  // The crest: an uneven arch with a half sun cut through it, corn card behind. It lies back
  // on the top board until the shelf stands, and is raised last.
  hinges.pediment = { parent: "shelf", at: [0, -220, FRONT - 6], axis: "x", folded: -PI / 2, rest: 0, move: "pediment", appears: "shelf" };
  const crest = cutter(cards, "shelf", "pediment");
  const [sx, sy] = [half * 0.06, -228];
  const rays = [-1.18, -0.62, -0.06, 0.52, 1.12]
    .map((turn, i) => {
      const at = (a: number, r: number) => `${(sx + Math.sin(a) * r).toFixed(1)} ${(sy - Math.cos(a) * r).toFixed(1)}`;
      const far = 21 + (i % 2) * 4 - (i === 4 ? 2 : 0);
      return `M${at(turn - 0.07, 9)} L${at(turn - 0.19, far)} Q${at(turn, far + 5)} ${at(turn + 0.17, far)} L${at(turn + 0.07, 9)} Z`;
    })
    .join(" ");
  const sun = `M${sx - 7} ${sy + 3} C${sx - 7} ${sy - 8} ${sx + 7.4} ${sy - 8} ${sx + 7} ${sy + 3} Z`;
  crest("corn", FRONT - 8, `M${sx - 36} -221 C${sx - 32} -266 ${sx + 34} -268 ${sx + 36} -221 Z`, { t: 1.4, glow: 0.8, order: 0.3 });
  crest(
    "cream",
    FRONT - 6,
    `M${-half + 8} -219 L${half - 8} -219 Q${half - 10} -230 ${half - 24} -229 C${half - 52} -231 ${half * 0.52} -224 ${half * 0.36} -240 C${half * 0.3} -258 ${half * 0.2} -262 ${sx} -263 C${-half * 0.2} -264 ${-half * 0.22} -250 ${-half * 0.34} -240 C${-half * 0.5} -227 ${-half + 46} -236 ${-half + 26} -231 Q${-half + 9} -230 ${-half + 8} -219 Z`,
    { t: 4, holes: `${rays} ${sun}` },
  );
  // A curl cut at each shoulder, turning the opposite way.
  for (const [cx, side] of [
    [-half * 0.56, 1],
    [half * 0.6, -1],
  ]) {
    crest("chili", FRONT - 2, `M${cx - side * 12} -222 C${cx - side * 10} -236 ${cx + side * 9} -236 ${cx + side * 8} -227 C${cx + side * 7} -221 ${cx - side * 2} -222 ${cx - side * 1} -227 C${cx + side * 1} -224 ${cx + side * 4} -225 ${cx + side * 4} -228 C${cx + side * 3} -233 ${cx - side * 6} -231 ${cx - side * 6} -222 Z`, { t: 1.4, glow: 0.4, order: 0.34 });
  }
  crest("chili", FRONT - 1.6, oval(sx, -263, 4.2, 4.2, 261, 7), { t: 2 });

  const row = (ceiling: number, floor: number): Row => ({ left: -half + 17, right: half - 17, floor, ceiling, back: BACK + 5, front: FRONT });
  return [row(-211, -125), row(-116, -30)];
}

// ——— The shade each thing leaves where it stands ———

function shadesOf(layout: Layout, rows: Row[]): Shade[] {
  const { half, window: w, plant: p, cactus: c, rug: r, side } = layout;
  const inner = innerOf(layout);
  const shade = (
    casts: GroupName,
    hinge: string,
    plane: Shade["plane"],
    x: number,
    y: number,
    width: number,
    height: number,
    z: number,
    strength: number,
    shape: Shade["shape"] = "box",
  ): Shade => ({ casts, hinge, plane, x, y, width, height, z, strength, shape });
  return [
    // Where wall meets floor, little light gets in.
    shade("wallRight", "floor", "floor", 0, 22, 620, 46, 1.5, 0.36, "band"),
    // Flipped: it is darkest at its foot.
    ...(
      [
        ["wallMid", -inner, inner],
        ["wallLeft", -side, -inner],
        ["wallRight", inner, side],
      ] as const
    ).map(([panel, x0, x1]) => shade(panel, panel, "front", (x0 + x1) / 2, -7, x1 - x0, -15, 4.6, 0.22, "band")),
    // The shelf on the wall behind it and on the floor beneath it.
    shade("shelf", "wallMid", "front", 16, -126, 2 * half + 44, 286, 0.6, 0.34),
    shade("shelf", "floor", "floor", 10, 68, 2 * half + 62, 76, 1.6, 0.5),
    ...rows.map((row) => shade("shelf", "shelf", "front", 0, row.ceiling + 22, 2 * half - 44, 44, BACK + 5.2, 0.44, "band")),
    shade("shutterLeft", windowOn(layout), "front", w.x + 7, w.sill + 17, w.width + 30, 30, 0.7, 0.34),
    shade("pot", "floor", "floor", p.x + 6, p.z + 4, 82 * p.scale, 46 * p.scale, 1.7, 0.55, "round"),
    shade("cactus", "floor", "floor", c.x + 5, c.z + 3, 60 * c.scale, 34 * c.scale, 1.7, 0.55, "round"),
    shade("rug", "rug", "floor", (r.left + r.right) / 2 + 7, (r.back + r.front) / 2 + 5, r.right - r.left + 26, r.front - r.back + 22, 1.65, 0.3),
  ];
}

function halosOf({ lamp: l, half, window: w }: Layout): Halo[] {
  return [
    { hinge: "lamp", x: l.x, y: l.bottom - 16, z: 124, size: 170, strength: 0.6 },
    { hinge: "pediment", x: half * 0.06, y: -236, z: FRONT + 6, size: 96, strength: 0.22 },
    { hinge: "moon", x: w.x + 17, y: w.top + 34, z: -13, size: 62, strength: 0.5 },
  ];
}

export function drawRoom(framing: Framing): Room {
  const layout = layoutOf(framing);
  const cards: Card[] = [];
  const hinges: Record<string, Hinge> = {};
  floor(layout, cards, hinges);
  wall(layout, cards, hinges);
  windowCards(layout, cards, hinges);
  outside(layout, cards, hinges);
  lamp(layout, cards, hinges);
  rug(layout, cards, hinges);
  plant(layout, cards, hinges);
  cactus(layout, cards, hinges);
  ladder(layout, cards, hinges);
  const rows = shelf(layout, cards, hinges);
  const edge = layout.half;
  return {
    framing,
    cards,
    hinges,
    shades: shadesOf(layout, rows),
    halos: halosOf(layout),
    rows,
    anchors: {
      take: [0, -163, FRONT],
      tags: [
        [-edge * 0.64, -18, FRONT + 6],
        [edge * 0.08, -18, FRONT + 6],
        [edge * 0.56, -18, FRONT + 6],
      ],
    },
  };
}
