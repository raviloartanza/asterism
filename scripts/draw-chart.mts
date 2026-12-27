// Draws the sky (DESIGN.md, Theme and Art Direction): run `node scripts/draw-chart.mts` after
// changing it, and commit what it writes. It writes two drawings. The sky of the first paint is
// the star trails (src/sky/trails.ts) with the engraved figures among them. The printed chart of
// the book's endpapers is the atlas's plate, with its grid. Everything that has to look composed
// is placed by hand here; only the faint stars and the trails are scattered, from fixed seeds.
//
// The measure: the book stands at the middle and is 1000 units high, so it covers x -370..370,
// y -500..500, and the pole of the sky is its middle. A laptop shows about 2350 by 1470 of it, a
// phone about 1030 by 2230.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { makeTrails, type Trail } from "../src/sky/trails.ts";

type Point = [number, number];

const EXTENT = { left: -2000, top: -1000, right: 2000, bottom: 1500 };
const BOOK = { x: 370, y: 500 };
/** The pole the printed plate is drawn about, above the book and to its right. */
const POLE: Point = [170, -610];

const whole = (n: number) => Math.round(n);
const tenth = (n: number) => Math.round(n * 10) / 10;
const at = ([x, y]: Point, radius: number, degrees: number): Point => [
  x + radius * Math.cos((degrees * Math.PI) / 180),
  y + radius * Math.sin((degrees * Math.PI) / 180),
];

/** A fixed stream of chance, so that the same script draws the same chart. */
let seed = 1801;
const chance = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (low: number, high: number) => low + (high - low) * chance();

/** Relative path steps from one point to the next, in whole units. */
function path(points: Point[], closed = false) {
  let [x, y] = points[0].map(whole);
  let d = `M${x} ${y}`;
  let steps = "";
  for (const point of points.slice(1)) {
    const [nx, ny] = point.map(whole);
    steps += `${steps ? " " : ""}${nx - x} ${ny - y}`;
    [x, y] = [nx, ny];
  }
  if (steps) d += `l${steps}`;
  return closed ? `${d}z` : d;
}

/** Ticks or dots along a circle are a dashed stroke: one element for hundreds of marks. */
const circle = ([cx, cy]: Point, r: number, more = "") => `<circle cx="${cx}" cy="${cy}" r="${r}"${more}/>`;

function ticks(centre: Point, r: number, wide: number, every: number, width: number, name = "k") {
  const round = 2 * Math.PI * r;
  const step = round / (360 / every);
  return circle(centre, r, ` class="${name}" stroke-width="${wide}" stroke-dasharray="${width} ${tenth(step - width)}"`);
}

/* ——— The grid: declination circles, hour lines, the equator with its graduation ——— */

const RIM = 1262;
/** Circles about the pole; the two of the rim stand out from the rest. */
const RINGS = [70, 240, 410, 580, 750, 920, 1090, 1430, 1600, 1770, 1940, 2110, 2280];
const HOURS = 24;
const HOUR_AT = 7;

function grid() {
  let out = "";
  for (const r of RINGS) out += circle(POLE, r);
  // Half the hour lines stop short of the pole, where they would crowd each other.
  let spokes = "";
  for (let hour = 0; hour < HOURS; hour++) {
    const angle = HOUR_AT + (hour * 360) / HOURS;
    const from = at(POLE, hour % 2 ? 410 : 70, angle);
    const to = at(POLE, 2300, angle);
    spokes += path([from, to]);
  }
  out += `<path d="${spokes}"/>`;
  return out;
}

/** The graduated ring: two lines, a tick at every degree, a longer one at every fifth. */
function rim() {
  return (
    circle(POLE, RIM) +
    circle(POLE, RIM + 34) +
    circle(POLE, RIM + 42) +
    ticks(POLE, RIM + 8, 16, 1, 1.8) +
    ticks(POLE, RIM + 17, 34, 5, 2.4)
  );
}

/** A small cross where an hour line meets every other circle. */
function crosses() {
  let d = "";
  for (const r of [410, 750, 1090, 1600, 1940]) {
    for (let hour = 0; hour < HOURS; hour += 2) {
      const [x, y] = at(POLE, r, HOUR_AT + (hour * 360) / HOURS);
      if (x < EXTENT.left || x > EXTENT.right || y < EXTENT.top || y > EXTENT.bottom) continue;
      if (Math.abs(x) < BOOK.x - 20 && Math.abs(y) < BOOK.y - 20) continue;
      d += `M${whole(x) - 11} ${whole(y)}h22m-11-11v22`;
    }
  }
  return `<path d="${d}"/>`;
}

/** The pole itself: a small star in two rings, its axes running a little past them. */
function pole() {
  const [x, y] = POLE;
  return (
    circle(POLE, 13) +
    circle(POLE, 21) +
    `<path d="M${x - 34} ${y}h68M${x} ${y - 34}v68"/>` +
    `<path class="s" d="${star(1, [x, y], 0.62)}"/>`
  );
}

/* ——— The ecliptic: a graduated band on a circle of its own, at its own angle ——— */

const ECLIPTIC: Point = [-1000, 2900];
const ECLIPTIC_R = 3100;

function ecliptic() {
  return (
    // By day it is washed with ochre.
    circle(ECLIPTIC, ECLIPTIC_R + 21, ` class="t t-ochre" stroke-width="42"`) +
    circle(ECLIPTIC, ECLIPTIC_R) +
    circle(ECLIPTIC, ECLIPTIC_R + 42) +
    circle(ECLIPTIC, ECLIPTIC_R + 50) +
    ticks(ECLIPTIC, ECLIPTIC_R + 8, 16, 1 / 3, 1.8) +
    // The scale: every other stretch filled, as on the neatline of a map.
    ticks(ECLIPTIC, ECLIPTIC_R + 29, 5, 4, 108)
  );
}

/* ——— Boundaries, dotted as Bode drew them, and the tints laid along them by hand ——— */

/** A long, easy curve through points placed by hand (Catmull-Rom, written as cubic steps). */
function sweep(points: Point[]) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [before, from, to, after] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const bend = (a: Point, b: Point, c: Point): string =>
      `${whole(b[0] + (c[0] - a[0]) / 6)} ${whole(b[1] + (c[1] - a[1]) / 6)}`;
    d += `C${bend(before, from, to)} ${bend(after, to, from)} ${to[0]} ${to[1]}`;
  }
  return d;
}

/** Where one invented region ends and the next begins. */
const BOUNDARIES: { d: string; tint: string; off: Point }[] = [
  // Upper left, and down round the quill to the foot.
  { d: sweep([[-1270, -1000], [-1215, -690], [-1340, -420], [-1290, -150], [-1330, 130], [-1190, 390], [-930, 520], [-760, 700], [-790, 960], [-900, 1180], [-870, 1500]]), tint: "rose", off: [13, 4] },
  // From the quill's tip up toward the pole.
  { d: sweep([[-1290, -150], [-1060, -330], [-780, -400], [-590, -560], [-600, -780], [-520, -1000]]), tint: "verdigris", off: [-8, 10] },
  // Upper right, about the kite.
  { d: sweep([[560, -1000], [640, -740], [600, -500], [720, -330], [990, -150], [1270, -170], [1520, -330], [1780, -330], [2000, -420]]), tint: "ochre", off: [0, 13] },
  // Right: round the lantern and down.
  { d: sweep([[720, -330], [500, -140], [470, 120], [560, 340], [820, 420], [1010, 400], [1150, 500], [1160, 760], [1310, 1010], [1620, 1100], [2000, 1060]]), tint: "dusk", off: [-13, 3] },
  // Below the book, where a phone has its foot.
  { d: sweep([[-760, 700], [-480, 790], [-190, 780], [50, 870], [180, 1090], [480, 1190], [800, 1140], [1160, 760]]), tint: "verdigris", off: [0, -12] },
];

/** Each boundary is drawn once, and laid three times: twice in its tint, once dotted. */
function tints() {
  return (
    `<defs>${BOUNDARIES.map(({ d }, at) => `<path id="sky-b${at}" d="${d}"/>`).join("")}</defs>` +
    BOUNDARIES.map(
      ({ tint, off }, at) =>
        `<use href="#sky-b${at}" class="t t-${tint}" stroke-width="19" transform="translate(${off.join(" ")})"/>` +
        `<use href="#sky-b${at}" class="t t-${tint}" stroke-width="5" transform="translate(${off.map((n) => tenth(n * 0.45)).join(" ")})"/>`,
    ).join("")
  );
}

const boundaries = () => BOUNDARIES.map((_, at) => `<use href="#sky-b${at}" class="b"/>`).join("");

/* ——— Stars, cut as a printer cuts them ——— */

/** Rays by size: each tip's share of the radius, clockwise from the top; no two halves alike. */
const CUTS: Record<1 | 2 | 3, { radius: number; rays: number[]; waist: number }> = {
  1: { radius: 21, rays: [1, 0.46, 0.84, 0.52, 0.95, 0.42, 0.88, 0.5], waist: 0.2 },
  2: { radius: 13, rays: [1, 0.74, 0.88, 0.94, 0.72, 0.84], waist: 0.27 },
  3: { radius: 9, rays: [1, 0.72, 0.92, 0.78], waist: 0.26 },
};

/** A star as steps from its first tip: the same words for every star of a size. */
function outline(size: 1 | 2 | 3, scale: number) {
  const { radius, rays, waist } = CUTS[size];
  const turn = 360 / rays.length;
  const points: Point[] = [];
  rays.forEach((length, ray) => {
    points.push(at([0, 0], radius * scale * length, -90 + ray * turn));
    points.push(at([0, 0], radius * scale * waist, -90 + (ray + 0.5) * turn));
  });
  const tip = points[0];
  let [x, y] = tip.map(tenth);
  let steps = "";
  for (const point of points.slice(1)) {
    const [nx, ny] = point.map(tenth);
    steps += ` ${tenth(nx - x)} ${tenth(ny - y)}`;
    [x, y] = [nx, ny];
  }
  return { tip, steps: `l${steps.trim()}z`.replace(/ -/g, "-") };
}

function star(size: 1 | 2 | 3, [x, y]: Point, scale = 1) {
  const { tip, steps } = outline(size, scale);
  return `M${tenth(x + tip[0])} ${tenth(y + tip[1])}${steps}`;
}

const stars = (size: 1 | 2 | 3, places: Point[], name = "s") =>
  places.length ? `<path class="${name}" d="${places.map((place) => star(size, place)).join("")}"/>` : "";

/** Dots, the faintest: each a stroke of no length, written as a step from the one before. */
function dots(places: Point[], name: string) {
  let x = 0;
  let y = 0;
  let d = "";
  for (const [px, py] of [...places].sort((a, b) => a[0] - b[0])) {
    const [nx, ny] = [whole(px), whole(py)];
    d += d ? `m${nx - x} ${ny - y}h0` : `M${nx} ${ny}h0`;
    [x, y] = [nx, ny];
  }
  return `<path class="${name}" d="${d.replace(/ -/g, "-")}"/>`;
}

/* ——— Invented figures, their stars joined by thin lines ——— */

type Figure = { stars: [number, number, 1 | 2 | 3][]; lines: [number, number][] };

const FIGURES: Figure[] = [
  // The quill, along the engraved feather at the left.
  {
    stars: [[-1060, 360, 2], [-945, 190, 3], [-850, 10, 1], [-705, -95, 2], [-615, -285, 1], [-775, -225, 3], [-995, 45, 3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2], [2, 6], [6, 1]],
  },
  // The kite, upper right.
  {
    stars: [[760, -560, 2], [930, -700, 1], [1110, -560, 3], [985, -430, 2], [1080, -300, 3], [1010, -190, 3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 3], [3, 4], [4, 5]],
  },
  // The lantern, right of the book.
  {
    stars: [[610, -60, 3], [760, -110, 2], [920, -40, 3], [905, 230, 2], [650, 250, 1], [770, -250, 3]],
    lines: [[5, 0], [5, 2], [0, 2], [0, 4], [2, 3], [4, 3], [1, 5]],
  },
  // The sickle, lower right.
  {
    stars: [[1330, 260, 3], [1480, 330, 2], [1520, 480, 3], [1420, 600, 1], [1250, 590, 3], [1560, 680, 3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]],
  },
  // The lamp post, far left.
  {
    stars: [[-1600, -560, 3], [-1500, -430, 2], [-1620, -300, 3], [-1470, -80, 3], [-1360, 40, 2]],
    lines: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4]],
  },
];

/** A line stops short of the stars it joins, as an engraver stops his. */
function joins(figures: Figure[]) {
  let d = "";
  for (const figure of figures) {
    for (const [a, b] of figure.lines) {
      const [ax, ay, as] = figure.stars[a];
      const [bx, by, bs] = figure.stars[b];
      const long = Math.hypot(bx - ax, by - ay);
      const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
      const gap = (size: 1 | 2 | 3) => CUTS[size].radius + 7;
      d += path([
        [ax + ux * gap(as), ay + uy * gap(as)],
        [bx - ux * gap(bs), by - uy * gap(bs)],
      ]);
    }
  }
  return `<path class="f" d="${d}"/>`;
}

/* ——— The engravings: a quill and a fish, built of lines that follow their form ——— */

/** A point on a cubic curve, and the direction the curve takes there. */
function bezier(p: [Point, Point, Point, Point], t: number) {
  const u = 1 - t;
  const spot = (i: 0 | 1) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i];
  const slope = (i: 0 | 1) =>
    3 * u * u * (p[1][i] - p[0][i]) + 6 * u * t * (p[2][i] - p[1][i]) + 3 * t * t * (p[3][i] - p[2][i]);
  const long = Math.hypot(slope(0), slope(1));
  return { point: [spot(0), spot(1)] as Point, along: [slope(0) / long, slope(1) / long] as Point };
}

const curve = (from: Point, bend: Point, to: Point) =>
  `M${whole(from[0])} ${whole(from[1])}q${whole(bend[0] - from[0])} ${whole(bend[1] - from[1])} ${whole(to[0] - from[0])} ${whole(to[1] - from[1])}`;

function quill() {
  // The shaft from the cut nib at the lower left to the tip at the upper right.
  const shaft: [Point, Point, Point, Point] = [[-1150, 520], [-965, 260], [-830, -90], [-560, -340]];
  /** A point beside the shaft: `half` units to one hand of it. */
  const beside = (t: number, half: number): Point => {
    const { point, along } = bezier(shaft, t);
    return [point[0] - along[1] * half, point[1] + along[0] * half];
  };
  // The barrel and the shaft in two lines that close to the tip; the nib is cut and slit.
  const barrel = [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  const thick = (t: number) => (t < 0.04 ? 2 + t * 200 : 10 * (1 - t) ** 0.8);
  let d =
    path(barrel.map((t) => beside(t, thick(t)))) +
    path(barrel.map((t) => beside(t, -thick(t)))) +
    path([[-1150, 520], [-1122, 479]]);

  // The vane: barbs leave the shaft close to it and turn outward, with a half barb between
  // each two to shade the middle; it is notched where the feather has parted.
  const width = (t: number) => Math.min(1, ((t - 0.2) / 0.2) ** 0.5) * Math.min(1, ((1.04 - t) / 0.36) ** 0.55);
  const BARBS = 52;
  for (const hand of [1, -1]) {
    const reach = hand === 1 ? 176 : 128;
    const notches = hand === 1 ? [19, 36] : [27];
    let edge: Point[] = [];
    for (let i = 1; i <= BARBS * 2; i++) {
      const whole_ = i % 2 === 0;
      const t = 0.2 + (0.775 * i) / (BARBS * 2);
      const { point, along } = bezier(shaft, t);
      const out: Point = [-along[1] * hand, along[0] * hand];
      const notch = notches.some((n) => whole_ && i / 2 >= n && i / 2 < n + 3);
      const depth = notch ? 0.5 + 0.17 * (i / 2 - notches.find((n) => i / 2 >= n && i / 2 < n + 3)!) : 1;
      const long = reach * width(t) * (whole_ ? between(0.95, 1.04) * depth : between(0.34, 0.46));
      const step = (o: number, a: number): Point => [point[0] + out[0] * long * o + along[0] * long * a, point[1] + out[1] * long * o + along[1] * long * a];
      const tip = step(0.66, 0.74);
      d += curve(point, step(0.2, 0.36), tip);
      if (!whole_) continue;
      if (notch && depth === 0.5) {
        d += path(edge);
        edge = [];
      }
      edge.push(tip);
    }
    d += path(edge);
  }
  // The down at the foot of the vane, loose and curling.
  for (let i = 0; i < 12; i++) {
    const t = 0.17 + i * 0.006;
    const { point, along } = bezier(shaft, t);
    const hand = i % 2 ? 1 : -1;
    const long = between(36, 74);
    const tip = beside(t + between(0.01, 0.06), hand * long);
    d += curve(point, [tip[0] - along[0] * 44, tip[1] - along[1] * 44], tip);
  }
  return `<path id="sky-quill" class="sky-cut" d="${d}"/>`;
}

/**
 * A lantern, engraved inside the stars that make its figure: ring, cap, three panes with the
 * far one in shade, the flame, and the foot.
 */
function lantern() {
  const d = [
    // The ring it hangs by.
    "M770-262a20 20 0 1 0 .1 0M770-252a10 10 0 1 0 .1 0M762-222v12M778-222v12",
    // The cap: a little dome over a wide eave.
    "M742-190q28-30 56 0M742-190h56M732-178h76M732-178v-12h76v12",
    "M732-178Q700-108 628-72M808-178Q840-106 912-62M752-178q-12 62-40 100M790-178q14 66 36 108",
    "M622-72Q766-96 916-62M622-72l6 16Q766-78 910-46l6-16",
    // The panes: two edges forward and the two sides, the sill and the foot.
    "M636-58L660 214M650-60L672 212M712-72l8 298M724-73l8 298M826-68l-10 294M838-66l-10 292M906-47l-20 260M894-49l-18 262",
    "M660 214q108 26 226-1M658 228q112 28 230-2M668 244q102 24 210-2M668 244l-12 22q120 30 240-2l-18-22",
    "M712 278l10 18q50 12 100-2l8-18M760 298v10a10 10 0 1 0 .1 0",
    // The flame on its wick, and the burner under it.
    "M772 40C752 76 746 98 758 118s36 18 40-4S792 74 772 40M773 78c-8 18-12 30-4 40s18 4 16-10",
    "M772 130v22M748 152h50l-8 26h-34ZM773 178v48",
    // The light it gives, in short strokes.
    "M772 14v-22M734 36l-12-16M808 34l12-16M724 80l-22-5M822 76l22-6",
  ];
  // The far pane in shade: lines that follow its lean.
  let shade = "";
  for (let i = 0; i < 17; i++) {
    const y = -46 + i * 15;
    shade += `M${whole(840 - i * 0.7)} ${whole(y + 6)}l${whole(52 - i * 0.6)} ${8}`;
  }
  // And the cap's.
  for (let i = 0; i < 6; i++) shade += `M${814 + i * 13} ${-150 + i * 15}q-6 30-2 ${60 - i * 7}`;
  return `<path class="sky-cut" d="${d.join("")}${shade}"/>`;
}

function fish() {
  // Head to the left, swimming toward the book, below and right of it.
  const d = [
    // Back and belly, from the mouth to the root of the tail.
    "M470 720C540 650 660 628 760 650S905 712 955 722",
    "M470 720C520 778 640 806 760 788S905 744 955 738",
    // Gill, mouth, eye.
    "M552 667q34 52 4 118M470 720q26-2 46 10",
    "M512 700a9 9 0 1 0 .1 0M512 706a3 3 0 1 0 .1 0",
    // The tail, two lobes of unlike size.
    "M955 722C985 700 1010 668 1056 652C1036 694 1030 712 1032 730C1030 748 1040 766 1062 798C1016 790 986 762 955 738",
    "M972 722l66-52M978 728l56-24M978 732l60 2M976 736l58 26M970 738l62 46",
    // Fins.
    "M640 640q40-50 112-42q-18 22-12 46M672 627l18 20M698 612l18 36M726 604l12 42",
    "M668 800q14 40 66 50q-8-26 4-58M690 800l16 36M716 797l12 42",
    "M580 744q42 6 58 34q-34 4-62-18",
  ];
  // Scales: rows of small arcs that follow the body.
  let scales = "";
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 9; col++) {
      const x = 586 + col * 38 + (row % 2) * 19;
      const y = 668 + row * 30 + Math.abs(col - 4) * (1.5 - row) * 2;
      if (x > 900 && (row === 0 || row === 3)) continue;
      scales += `M${x} ${whole(y)}q19 13 0 27`;
    }
  }
  // Drawn large, then set down at its own size below the lantern, clear of the plate's foot on
  // the widest windows.
  return `<g class="fish"><path class="sky-cut" transform="translate(268 20) scale(0.78)" d="${d.join("")}${scales}"/></g>`;
}

/* ——— Where stars may stand ——— */

/** By hand: the bright ones, spread so that every shape of window has a few, and no row forms. */
const BRIGHT: Point[] = [
  [-1760, 150], [-1330, -640], [-1390, 560], [-430, -590], [-505, 120], [-560, 420], [-470, -330],
  [510, -450], [470, 590], [1300, -720], [1450, -200], [1120, 420], [1760, 180], [1700, -520],
  [300, 800], [-400, 1180], [-840, 800], [900, 900], [-1660, 1050], [1640, 1100], [250, 1225],
];

const inBook = (x: number, y: number) => Math.abs(x) < BOOK.x + 26 && Math.abs(y) < BOOK.y + 22;
/** Where the line and the controls stand on one screen or another: no star, and few dots. */
const underText = (x: number, y: number) =>
  (Math.abs(x) < 540 && y > 505 && y < 650) || (Math.abs(x) < 420 && y > 840 && y < 1110);
/** How thick the sky is here: thinner near the book, patchy as a sky is. */
const density = (x: number, y: number) => {
  const beside = Math.hypot(Math.max(0, Math.abs(x) - BOOK.x), Math.max(0, Math.abs(y) - BOOK.y));
  const near = Math.min(1, 0.3 + beside / 420);
  const patches = 0.72 + 0.28 * Math.sin(x / 233 + Math.sin(y / 311) * 2) * Math.cos(y / 197 - x / 389);
  return near * patches;
};

const taken: [number, number, number][] = [
  ...BRIGHT.map(([x, y]): [number, number, number] => [x, y, 90]),
  ...FIGURES.flatMap((figure) => figure.stars.map(([x, y]): [number, number, number] => [x, y, 80])),
];

/** Scattered, none closer to another than `apart`, and fewer where the sky is to be quiet. */
function scatter(apart: number, clear: number, tries: number, quiet = 0) {
  const made: Point[] = [];
  for (let i = 0; i < tries; i++) {
    const x = between(EXTENT.left + 40, EXTENT.right - 40);
    const y = between(EXTENT.top + 40, EXTENT.bottom - 40);
    if (inBook(x, y) || chance() > density(x, y) * (underText(x, y) ? quiet : 1)) continue;
    if (taken.some(([tx, ty, own]) => Math.hypot(x - tx, y - ty) < Math.max(own, clear))) continue;
    if (made.some(([mx, my]) => Math.hypot(x - mx, y - my) < apart)) continue;
    made.push([x, y]);
    taken.push([x, y, clear]);
  }
  return made;
}

const third = scatter(255, 70, 2600);
const second = scatter(430, 90, 900);
const larger = scatter(130, 34, 2400, 0.2);
const smaller = scatter(90, 24, 5200, 0.2);

const figureStars = (size: 1 | 2 | 3, figures: Figure[]) =>
  figures.flatMap((figure) => figure.stars.filter(([, , s]) => s === size).map(([x, y]): Point => [x, y]));

/** A figure an engraving is drawn inside: its stars move with it where that is moved. */
const [quillFigure, kite, lanternFigure, ...others] = FIGURES;
const rest = [kite, ...others];
const carried = (name: string, figure: Figure) =>
  `<g class="${name}">${joins([figure])}${([1, 2, 3] as const).map((size) => stars(size, figureStars(size, [figure]))).join("")}</g>`;

const QUILL = quill();

const printedFar = [
  tints(),
  `<g class="l">${grid()}${crosses()}${pole()}</g>`,
  `<g class="r">${rim()}</g>`,
  `<g class="r">${ecliptic()}</g>`,
  boundaries(),
  `<g class="quill">${QUILL}</g>`,
  `<g class="lantern">${lantern()}</g>`,
  fish(),
  // On a tall phone the quill lies at the foot, below every word, as a pen is laid by a diary.
  `<g class="ph"><use href="#sky-quill" transform="translate(-4 1190) rotate(38) scale(0.4) translate(855 -88)"/></g>`,
  dots(larger, "d d2"),
  dots(smaller, "d"),
].join("");

const printedMiddle = [
  carried("quill", quillFigure),
  carried("lantern", lanternFigure),
  joins(rest),
  stars(1, figureStars(1, rest)),
  stars(2, [...figureStars(2, rest), ...second]),
  stars(3, [...figureStars(3, rest), ...third]),
].join("");

const printedNear = stars(1, BRIGHT);

/* ——— The sky: the star trails, and the figures among them ——— */

/** What a screen shows of the chart as the page arrives, a wide one and a tall phone: a trail
    wholly beyond both, or wholly under the book, is left to the canvas. */
const SHEETS = [
  [-1320, -750, 1320, 750],
  [-520, -750, 520, 1490],
];
const COVERED = [-BOOK.x, -BOOK.y, BOOK.x, BOOK.y];
const within = (x: number, y: number, [left, top, right, bottom]: number[]) => x > left && x < right && y > top && y < bottom;
const inSight = ({ r, head, sweep }: Trail) =>
  Array.from({ length: 17 }, (_, step) => head - (sweep * step) / 16).some((angle) => {
    const [x, y] = [r * Math.cos(angle), r * Math.sin(angle)];
    return SHEETS.some((sheet) => within(x, y, sheet)) && !within(x, y, COVERED);
  });

/** Half a head's sparkle, chart units. */
const SPARK = 8;
const step = (n: number, by: number) => Math.round(Math.round(n / by) * by * 100) / 100;

/**
 * The canvas draws every trail with its own width and strength (src/sky/shaders.ts). The first
 * paint gives each the nearest of a few, so that all of one look are one path and the page
 * stays light: under a tenth of a pixel's difference, which the handover does not show.
 */
const LOOKS = [
  { upTo: 0.3, strength: 0.26, width: 1.1 },
  { upTo: 0.48, strength: 0.38, width: 1.3 },
  { upTo: 0.72, strength: 0.6, width: 1.6 },
  { upTo: 1, strength: 0.88, width: 1.9 },
];
/** An arc cannot fade: each trail is one or two, the second fainter and thinner. Where each arc
    starts and ends, as a share of the trail. */
const FADES = [[0, 0.55], [0, 0.55], [0, 0.32, 0.72], [0, 0.32, 0.72]];

function trailGroup(list: Trail[]) {
  const paths = new Map<string, string>();
  const add = (look: string, d: string) => paths.set(look, (paths.get(look) ?? "") + d);
  const stroke = (name: string, width: number, strength: number) =>
    `class="${name}" stroke-width="${step(width, 0.1)}" stroke-opacity="${step(strength, 0.02)}"`;
  for (const trail of list) {
    const { r, head, sweep, gold, wash, spark } = trail;
    const at = LOOKS.findIndex((look) => trail.strength <= look.upTo);
    const { strength, width } = LOOKS[at];
    const point = (u: number) => {
      const angle = head - sweep * u;
      return `${whole(r * Math.cos(angle))} ${whole(r * Math.sin(angle))}`;
    };
    const arc = (from: number, to: number) => `M${point(from)}A${whole(r)} ${whole(r)} 0 0 0 ${point(to)}`;
    const ink = gold ? "tg" : "tp";
    if (wash !== null) add(`class="tw${wash}"`, arc(0, 0.5));
    for (let cut = 1; cut < FADES[at].length; cut++) {
      const mid = (FADES[at][cut - 1] + FADES[at][cut]) / 2;
      add(stroke(ink, width * (1 - 0.4 * mid), strength * (1 - mid) ** 1.15), arc(FADES[at][cut - 1], FADES[at][cut]));
    }
    // The brighter the star, the larger its head (as src/sky/shaders.ts).
    add(stroke(`th ${ink}`, width + 0.3 + 3 * strength * strength, strength), `M${point(0)}h0`);
    if (!spark) continue;
    const [x, y] = point(0).split(" ").map(Number);
    add(
      `class="tsp ${ink}" fill-opacity="${strength}"`,
      `M${x} ${y - SPARK}q0 ${SPARK} ${SPARK} ${SPARK}q-${SPARK} 0 -${SPARK} ${SPARK}q0 -${SPARK} -${SPARK} -${SPARK}q${SPARK} 0 ${SPARK} -${SPARK}z`,
    );
  }
  // Washes first, then the arcs, and the stars over them.
  const rank = (look: string) => (look.includes('"tw') ? 0 : look.includes('"th') || look.includes('"tsp') ? 2 : 1);
  return [...paths]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([look, d]) => `<path ${look} d="${d}"/>`)
    .join("");
}

const trails = makeTrails().filter(inSight);
/** One depth of the trails, in a group for each set of screens that shows them (sky.css). */
const trailsAt = (depth: number) =>
  `<g class="trails">${[0, 1]
    .map((tier) => `<g class="t${tier}">${trailGroup(trails.filter((t) => t.depth === depth && t.tier === tier))}</g>`)
    .join("")}</g>`;

/** A figure, and the same one turned about the pole so many degrees, so that it comes round
    again sooner. The styles move or hide a figure by its group, copies and all. */
const figure = (name: string, drawing: string, copies: number[] = []) =>
  `<g class="${name}"><g id="sky-fig-${name}">${drawing.replace(/class="f"/g, 'class="sky-f"').replace(/class="s"/g, 'class="sky-s"')}</g></g>` +
  copies.map((degrees) => `<g class="${name}"><use href="#sky-fig-${name}" transform="rotate(${degrees})"/></g>`).join("");

const starred = (of: Figure) =>
  joins([of]) + ([1, 2, 3] as const).map((size) => stars(size, figureStars(size, [of]))).join("");
const [sickle, post] = others;

const sky = {
  far: trailsAt(0),
  middle: [
    figure("quill", QUILL + starred(quillFigure), [110]),
    figure("lantern", lantern() + starred(lanternFigure), [100, 250]),
    figure("fish", fish().replace(/^<g class="fish">|<\/g>$/g, ""), [210]),
    figure("kite", starred(kite), [170]),
    figure("sickle", starred(sickle)),
    figure("post", starred(post)),
    // On a tall phone the quill lies at the foot, below every word, as a pen is laid by a diary.
    `<g class="ph"><use href="#sky-quill" transform="translate(-4 1360) rotate(38) scale(0.4) translate(855 -88)"/></g>`,
    trailsAt(1),
  ].join(""),
  near: trailsAt(2),
};

/* ——— The paper of the printed sheet ——— */

/** A colour token of the tokens file, so that the paper takes its colours from nowhere else. */
function token(name: string) {
  const css = readFileSync(new URL("../src/app/tokens.css", import.meta.url), "utf8");
  const found = css.match(new RegExp(`--color-${name}: (oklch\\([^)]*\\))`));
  if (!found) throw new Error(`src/app/tokens.css has no oklch() value for --color-${name}`);
  return found[1];
}

/** A tile of laid rag paper: short fibres lying every way, specks of the rag, soft mottling. */
function paper() {
  const TILE = 360;
  /** A mark near an edge is drawn again across it, so that the tiles join without a seam. */
  const around = (x: number, y: number, reach: number) =>
    [-TILE, 0, TILE]
      .flatMap((dx) => [-TILE, 0, TILE].map((dy): Point => [x + dx, y + dy]))
      .filter(([px, py]) => px > -reach && px < TILE + reach && py > -reach && py < TILE + reach);
  const fibres = ["", "", ""];
  for (let i = 0; i < 190; i++) {
    const [x, y, angle, long] = [between(0, TILE), between(0, TILE), between(0, 360), between(5, 17)];
    const [bx, by] = at([0, 0], long * 0.5, angle + between(-40, 40));
    const [ex, ey] = at([0, 0], long, angle);
    for (const [px, py] of around(x, y, 18)) {
      fibres[i % 3] += `M${tenth(px)} ${tenth(py)}q${tenth(bx)} ${tenth(by)} ${tenth(ex)} ${tenth(ey)}`;
    }
  }
  let specks = "";
  for (let i = 0; i < 240; i++) {
    for (const [px, py] of around(between(0, TILE), between(0, TILE), 2)) specks += `M${tenth(px)} ${tenth(py)}h0`;
  }
  const ink = token("brass");
  const strand = (d: string, width: number, opacity: number, colour = ink) =>
    `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" d="${d}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">` +
    strand(fibres[0], 0.6, 0.34) +
    strand(fibres[1], 0.9, 0.18) +
    strand(fibres[2], 0.7, 0.5, token("paper-glint")) +
    strand(specks, 1.1, 0.3) +
    `</svg>`
  );
}

mkdirSync(new URL("../public/sky/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/sky/paper.svg", import.meta.url), `${paper()}\n`);

/* ——— Where the page stars stand ——— */

/**
 * Places for one shape of window, nearest to the book first: in turn from its left and its
 * right, none on it, none where the line and its button stand, none crowding another. More
 * than sixty, for the windows that have no room for some of them.
 */
function placesFor(
  { left, top, right, bottom }: Record<"left" | "top" | "right" | "bottom", number>,
  apart: number,
  /** Where the line and its button stand on such a window. */
  written = underText,
) {
  const found: Point[] = [];
  for (let i = 0; i < 9000; i++) {
    const [x, y] = [between(left, right), between(top, bottom)];
    if ((Math.abs(x) < BOOK.x + 36 && Math.abs(y) < BOOK.y + 36) || written(x, y)) continue;
    if (found.some(([fx, fy]) => Math.hypot(x - fx, y - fy) < apart)) continue;
    found.push([whole(x), whole(y)]);
  }
  // Near first, loosely: by a ring alone they would stand round the book like a frame.
  const reach = found.map(
    ([x, y]): [Point, number] => [
      [x, y],
      Math.hypot(Math.max(0, Math.abs(x) - BOOK.x), Math.max(0, Math.abs(y) - BOOK.y)) + between(0, 190),
    ],
  );
  reach.sort((a, b) => a[1] - b[1]);
  const sides = [reach.filter(([[x]]) => x < 0), reach.filter(([[x]]) => x >= 0)];
  const turns: Point[] = [];
  while (turns.length < 84 && (sides[0].length || sides[1].length)) {
    const side = sides[turns.length % 2].length ? sides[turns.length % 2] : sides[(turns.length + 1) % 2];
    turns.push(side.shift()![0]);
  }
  return turns.flat();
}

const places = {
  wide: placesFor({ left: -950, top: -640, right: 950, bottom: 690 }, 118),
  upright: placesFor({ left: -495, top: -700, right: 495, bottom: 700 }, 72),
  // A phone has little to spare beside its book: most of its stars are above it and below.
  phone: placesFor({ left: -500, top: -700, right: 500, bottom: 1400 }, 66, (x, y) => Math.abs(x) < 420 && y > 850 && y < 1110),
};

writeFileSync(
  new URL("../src/sky/places.ts", import.meta.url),
  `// Written by scripts/draw-chart.mts. Places for the page stars in the chart's units, x and y
// in turn, nearest to the book first, for a window wider than high, one higher than wide, and
// a phone held upright.

export const PLACES = ${JSON.stringify(places)};
`,
);
for (const [shape, list] of Object.entries(places)) console.log(shape, list.length / 2, "places");

/* ——— The same lines in fewer words ——— */

/** How many numbers a command takes, and which of them are a point of the drawing. */
const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/**
 * A path's data as steps from where it stands, with no word said twice: every first load
 * carries the chart. The lines it gives are the ones it was given.
 */
function shorter(d: string) {
  const number = (n: number) => String(Math.round(n * 10) / 10 || 0).replace(/^(-?)0\./, "$1.");
  let [x, y, startX, startY] = [0, 0, 0, 0];
  let out = "";
  let said = "";
  const say = (command: string, numbers: number[]) => {
    // A move's further pairs are lines, so a line after it needs no word.
    let text = command === said || (said === "m" && command === "l") ? "" : command;
    for (const value of numbers.map(number)) text += (text === command || value.startsWith("-") ? "" : " ") + value;
    out += text;
    said = command;
  };
  for (const [, command, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const upper = command.toUpperCase();
    const relative = command !== upper;
    const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (upper === "Z") {
      out += "z";
      said = "z";
      [x, y] = [startX, startY];
      continue;
    }
    const size = TAKES[upper];
    if (!size || numbers.length % size) throw new Error(`cannot shorten ${command}${rest}`);
    for (let at = 0; at < numbers.length; at += size) {
      const step = numbers.slice(at, at + size);
      // The pairs after a move's first are lines.
      const act = upper === "M" && at > 0 ? "L" : upper;
      const ends = act === "H" ? [0] : act === "V" ? [] : act === "A" ? [5] : act === "C" ? [0, 2, 4] : act === "Q" || act === "S" ? [0, 2] : [0];
      const to = [...step];
      if (act === "V") {
        if (!relative) to[0] -= y;
      } else if (!relative) {
        for (const i of ends) {
          to[i] -= x;
          if (act !== "H") to[i + 1] -= y;
        }
      }
      // Kept as they will be read, so that no rounding builds up along a path.
      to.forEach((value, i) => (to[i] = Math.round(value * 10) / 10));
      if (act === "H") x += to[0];
      else if (act === "V") y += to[0];
      else {
        x = Math.round((x + to[to.length - 2]) * 10) / 10;
        y = Math.round((y + to[to.length - 1]) * 10) / 10;
      }
      if (act === "M") [startX, startY] = [x, y];
      say(act.toLowerCase(), to);
    }
  }
  return out;
}

const compact = (drawing: string) => drawing.replace(/ d="([^"]*)"/g, (_, d: string) => ` d="${shorter(d)}"`);

/* ——— The name ——— */

/**
 * "ASTERISM" in Antonio 700, spaced as capitals are, as the outlines of the font: its eight
 * letters weigh a tenth of the file that holds every one.
 */
/** A glyph's outline, as the reader gives it. */
type Outline = { scale(x: number, y: number): Outline; translate(x: number, y: number): Outline; toSVG(): string };

function wordmark() {
  // The reader of font files that Next.js brings for its own use.
  const open = createRequire(import.meta.url)("next/dist/compiled/@next/font/dist/fontkit").default;
  const font = open(readFileSync(new URL("../assets/fonts/antonio-latin-700.woff2", import.meta.url)));
  const run = font.layout("ASTERISM");
  const spacing = 0.14 * font.unitsPerEm;
  // Round letters reach a little over the capital's height and under its foot.
  const over = 24;
  // A tenth of the font's own units is finer than a screen can show.
  const small = 0.1;
  let x = 0;
  let d = "";
  run.glyphs.forEach((glyph: { path: Outline }, at: number) => {
    d += glyph.path.scale(small, -small).translate(x * small, 0).toSVG();
    x += run.positions[at].xAdvance + spacing;
  });
  const width = Math.round((x - spacing) * small);
  const top = Math.round((font.capHeight + over) * small);
  const bottom = Math.round(over * small);
  return {
    d: shorter(d.replace(/\d+\.\d+/g, (n) => String(Math.round(Number(n))))),
    viewBox: `0 ${-top} ${width} ${top + bottom}`,
    /** In ems of the name's size. */
    width: +(width / small / font.unitsPerEm).toFixed(3),
    height: +((top + bottom) / small / font.unitsPerEm).toFixed(3),
  };
}

writeFileSync(
  new URL("../src/sky/wordmark.ts", import.meta.url),
  `// Written by scripts/draw-chart.mts from assets/fonts/antonio-latin-700.woff2 (OFL).

export const WORDMARK = ${JSON.stringify(wordmark())};
`,
);

writeFileSync(
  new URL("../src/sky/chart-box.ts", import.meta.url),
  `// Written by scripts/draw-chart.mts: change the script, not this file.

/** The measure of the chart: the book's middle at 0 0, and 1000 units to its height. */
export const CHART_BOX = ${JSON.stringify({ left: EXTENT.left, top: EXTENT.top, width: EXTENT.right - EXTENT.left, height: EXTENT.bottom - EXTENT.top })} as const;
`,
);

const out = `// Written by scripts/draw-chart.mts: change the script, not this file.

/** The sky in its three depths: each a layer of it, far to near. */
export const CHART = {
  far: '${compact(sky.far)}',
  middle: '${compact(sky.middle)}',
  near: '${compact(sky.near)}',
} as const;
`;

writeFileSync(new URL("../src/sky/chart-data.ts", import.meta.url), out);
for (const [name, layer] of Object.entries(sky)) console.log(name, compact(layer).length);
console.log("trails in the drawing", trails.length);

/* ——— The endpapers ——— */

/*
 * The book's endpapers are printed with the chart (DESIGN.md, The Book): a leaf of it about the
 * pole, in the day's colours on ivory in either theme, as a printed thing keeps its colours. It
 * is drawn here as one picture with its own styles, for the scene to take as a texture. Where
 * the plate leaves the sheet clear for the book, the leaf has stars of its own.
 */
function endpaper() {
  // The leaf's own stars are as they were first printed, whatever is scattered before them.
  seed = 1723253752;
  /** As broad as it is high as the endpaper itself is (src/scene/binding.ts). */
  const [wide, tall] = [1560, 2088];
  const [left, top] = [-445, -990];
  const clear = (apart: number, tries: number) => {
    const made: Point[] = [];
    for (let i = 0; i < tries; i++) {
      const [x, y] = [between(-BOOK.x, BOOK.x), between(-BOOK.y, BOOK.y)];
      if (made.some(([mx, my]) => Math.hypot(x - mx, y - my) < apart)) continue;
      made.push([x, y]);
    }
    return made;
  };
  const filled = [dots(clear(120, 400), "d d2"), dots(clear(62, 1400), "d"), stars(3, clear(230, 90))].join("");

  const colour = (name: string) => token(name);
  const stroke = (name: string, opacity: number, width: number) =>
    `fill:none;stroke:${colour(name)};stroke-opacity:${opacity};stroke-width:${width}`;
  const hair = "vector-effect:non-scaling-stroke";
  const style = [
    `.l>circle,.l>path:not(.k),.r>circle,.r>path:not(.k){${stroke("brass", 0.55, 1.3)};${hair}}`,
    `.f{${stroke("black", 0.45, 1.3)};${hair}}`,
    `.sky-cut{${stroke("brass", 0.75, 1.3)};stroke-linecap:round;stroke-linejoin:round;${hair}}`,
    `.k{fill:none;stroke:${colour("brass")};stroke-opacity:.55}`,
    `.b{${stroke("black", 0.5, 3.4)};stroke-dasharray:.1 11;stroke-linecap:round}`,
    `.t{fill:none;stroke:transparent;stroke-linecap:round}`,
    ...(["rose", "verdigris", "ochre", "dusk"] as const).map(
      (name, i) => `.t-${name}{stroke:${colour(name)};stroke-opacity:${[0.34, 0.3, 0.3, 0.24][i]}}`,
    ),
    `.s{fill:${colour("black")};fill-opacity:.82}`,
    `.d{${stroke("black", 0.56, 4.4)};stroke-linecap:round}`,
    `.d2{stroke-width:6.4}`,
    `.ph{display:none}`,
  ].join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${wide} ${tall}" width="${wide}" height="${tall}">` +
    `<style>${style}</style>` +
    `<rect x="${left}" y="${top}" width="${wide}" height="${tall}" fill="${colour("ivory")}"/>` +
    printedFar +
    printedMiddle +
    printedNear +
    filled +
    `</svg>`
  );
}

writeFileSync(new URL("../public/sky/endpaper.svg", import.meta.url), `${endpaper()}\n`);
