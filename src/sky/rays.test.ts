import { describe, expect, it } from "vitest";
import type { View } from "./flock";
import { aSpot, heapsOf, spotOf, type Stands } from "./heaps";
import { RAYS_LAST } from "./moments";
import { RAYS_WAIT } from "./moments";
import { aBurst, MOST_RAYS, MOTE, MOTES, pickBurst, placeMotes, shineRays, standsLater, type Burst } from "./rays";
import { BOOK, eyeOf, periodOf, RINGS } from "./whirl";

const LAPTOP: View = { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 };
const PHONE: View = { x: 195, y: 421.5, scale: 0.379, width: 390, height: 844 };

/** The near and the mid ring as they stand `t` s into the sky. */
const standing = (t: number): Stands[] =>
  [0, 1].map((ring) =>
    standsLater({ turn: RINGS[ring].at[0], drawn: RINGS[ring].at[1], asideX: 0, asideY: 0, carried: 0 }, ring, t),
  );

/** The name in its corner, and a line under the book. */
const texts = (view: View) =>
  [
    [20, 16, 200, 56],
    [view.x - 150, view.y + BOOK.tall * view.scale + 30, view.x + 150, view.y + BOOK.tall * view.scale + 60],
  ] as const;

function bursts(view: View, small: boolean) {
  const eye = eyeOf(view.scale, view.width, view.height);
  const all: { burst: Burst; stands: Stands[] }[] = [];
  const last = { x: -1e4, y: -1e4 };
  for (let k = 0; k < 40; k++) {
    const stands = standing(9 + 27 * k);
    const burst = aBurst();
    if (!pickBurst(burst, k, stands, view, eye, texts(view), small, last)) continue;
    // As the rings stand when it begins.
    expect(burst.wait).toBeLessThanOrEqual(RAYS_WAIT);
    stands.forEach((ring, i) => (stands[i] = standsLater(ring, i, burst.wait)));
    all.push({ burst, stands });
    const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], view.x, view.y, eye);
    last.x = spot.x;
    last.y = spot.y;
  }
  return { eye, all };
}

const spotsOf = (view: View, small: boolean, age: number) => {
  const { eye, all } = bursts(view, small);
  return all.map(({ burst, stands }) =>
    spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, standsLater(stands[burst.ring], burst.ring, age), view.x, view.y, eye),
  );
};

/** How far a place is from the closed book's box, px; 0 inside. */
const fromBook = (view: View, x: number, y: number) =>
  Math.hypot(Math.max(0, Math.abs(x - view.x) - BOOK.half * view.scale), Math.max(0, Math.abs(y - view.y) - BOOK.tall * view.scale));

describe.each([
  ["a laptop", LAPTOP, false],
  ["a phone", PHONE, true],
])("the cloud the rays break out behind, on %s", (_, view, small) => {
  it("is found nearly every time", () => {
    expect(bursts(view, small).all.length).toBeGreaterThanOrEqual(36);
  });

  it("is a heaped cloud of the near or the middle ring, where that ring is still there", () => {
    const { eye, all } = bursts(view, small);
    for (const { burst, stands } of all) {
      expect([0, 1]).toContain(burst.ring);
      const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], view.x, view.y, eye);
      const [come, whole, until, gone] = RINGS[burst.ring].band;
      expect(spot.v).toBeGreaterThanOrEqual((come + whole) / 2);
      expect(spot.v).toBeLessThanOrEqual((until + gone) / 2);
    }
  });

  it("stays in the window, clear of the book and of the texts, until the rays begin to go", () => {
    for (const age of [0, (RAYS_LAST - 3) / 2, RAYS_LAST - 3]) {
      for (const spot of spotsOf(view, small, age)) {
        // On a phone a great cloud may stand with its middle at the very edge.
        const spare = small ? view.width * 0.12 : 0;
        expect(spot.x).toBeGreaterThan(-spare);
        expect(spot.x).toBeLessThan(view.width + spare);
        expect(spot.y).toBeGreaterThan(0);
        expect(spot.y).toBeLessThan(view.height);
        expect(fromBook(view, spot.x, spot.y)).toBeGreaterThan(8);
        for (const [left, top, right, bottom] of texts(view))
          expect(Math.hypot(Math.max(left - spot.x, spot.x - right, 0), Math.max(top - spot.y, spot.y - bottom, 0))).toBeGreaterThan(20);
      }
    }
  });

  it("is never at the place of the one before", () => {
    const spots = spotsOf(view, small, 0);
    for (let i = 1; i < spots.length; i++) {
      expect(Math.hypot(spots[i].x - spots[i - 1].x, spots[i].y - spots[i - 1].y)).toBeGreaterThan(view.width * 0.2);
    }
  });

  // A fan that opens off the window is not seen: the rays have to show beyond their own cloud.
  it("leaves its rays room to be seen beyond the cloud", () => {
    const { eye, all } = bursts(view, small);
    for (const { burst, stands } of all) {
      const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], view.x, view.y, eye);
      const out = Math.atan2(spot.y - view.y, spot.x - view.x);
      let beyond = 0;
      for (let i = 0; i <= 8; i++) {
        const way = out + 2 * Math.PI * (burst.tilt + (i / 8 - 0.5) * burst.fan);
        // A cloud may stand half off a phone: its rays are seen from where they come in.
        for (let d = Math.min(spot.wide, spot.tall); d < 0.6 * view.height; d += 6) {
          const x = spot.x + d * Math.cos(way);
          const y = spot.y + d * Math.sin(way);
          if (x >= 0 && x <= view.width && y >= 0 && y <= view.height) beyond += 6;
        }
      }
      expect(beyond / 9).toBeGreaterThan(view.height * (small ? 0.04 : 0.09));
    }
  });

  it("sends its fan away from the book, never across it", () => {
    const { eye, all } = bursts(view, small);
    for (const { burst, stands } of all) {
      const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], view.x, view.y, eye);
      const out = Math.atan2(spot.y - view.y, spot.x - view.x);
      for (let i = 0; i <= 8; i++) {
        const way = out + 2 * Math.PI * (burst.tilt + (i / 8 - 0.5) * burst.fan);
        for (let d = 0; d <= 0.6 * view.height; d += 12) {
          expect(fromBook(view, spot.x + d * Math.cos(way), spot.y + d * Math.sin(way))).toBeGreaterThan(0);
        }
      }
    }
  });
});

/** Whether a cloud of the near ring stands over a place. */
function hidden(x: number, y: number, stands: Stands, view: View, eye: number) {
  const { sheet, band } = RINGS[0];
  const v = Math.log(Math.hypot(x - view.x, y - view.y) / eye);
  return heapsOf(sheet).some((heap) => {
    const n = Math.round(v / periodOf(sheet) + stands.drawn - heap.t);
    const over = spotOf(aSpot(), sheet, heap, n, stands, view.x, view.y, eye);
    const out = Math.atan2(over.y - view.y, over.x - view.x);
    const radial = (x - over.x) * Math.cos(out) + (y - over.y) * Math.sin(out);
    const along = (y - over.y) * Math.cos(out) - (x - over.x) * Math.sin(out);
    return over.v >= band[0] && (along / over.wide) ** 2 + (radial / over.tall) ** 2 < 0.6;
  });
}

// A ray that another cloud stands before is not seen, so the cloud with open blue about it is
// taken.
it("mostly breaks out on a laptop over blue that no near cloud hides", () => {
  const { eye, all } = bursts(LAPTOP, false);
  let open = 0;
  let places = 0;
  for (const { burst, stands } of all) {
    const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], LAPTOP.x, LAPTOP.y, eye);
    const out = Math.atan2(spot.y - LAPTOP.y, spot.x - LAPTOP.x);
    for (let i = 0; i <= 8; i++) {
      const way = out + 2 * Math.PI * (burst.tilt + (i / 8 - 0.5) * burst.fan);
      for (let d = Math.min(spot.wide, spot.tall) + 30; d < 0.5 * LAPTOP.height; d += 40) {
        const x = spot.x + d * Math.cos(way);
        const y = spot.y + d * Math.sin(way);
        if (x < 0 || x > LAPTOP.width || y < 0 || y > LAPTOP.height) continue;
        places++;
        if (!hidden(x, y, stands[0], LAPTOP, eye)) open++;
      }
    }
  }
  // By chance it would be three fifths.
  expect(open / places).toBeGreaterThan(0.65);
});

// The first cloud that would do at this moment stands in the corner with no blue beyond it.
it("looks on a little for a cloud with open blue about it, where the one at hand has none", () => {
  const burst = aBurst();
  const eye = eyeOf(PHONE.scale, PHONE.width, PHONE.height);
  expect(pickBurst(burst, 0, standing(24), PHONE, eye, texts(PHONE), true, { x: -1e4, y: -1e4 })).toBe(true);
  expect(burst.wait).toBeGreaterThan(0);
  expect(burst.wait).toBeLessThanOrEqual(RAYS_WAIT);
});

const TABLET: View = { x: 410, y: 590, scale: 0.6, width: 820, height: 1180 };

it.each([
  ["a laptop", LAPTOP, false, "x"],
  ["a tablet held upright", TABLET, false, "y"],
  ["a phone held upright", PHONE, true, "y"],
] as const)("breaks a second burst out on the other side of the book, and not before the first, on %s", (_, view, small, axis) => {
  const eye = eyeOf(view.scale, view.width, view.height);
  let found = 0;
  for (let k = 0; k < 30; k++) {
    const stands = standing(9 + 27 * k);
    const spot = (burst: Burst) =>
      spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, standsLater(stands[burst.ring], burst.ring, burst.wait), view.x, view.y, eye);
    const [first, second] = [aBurst(), aBurst()];
    if (!pickBurst(first, k, stands, view, eye, texts(view), small, { x: -1e4, y: -1e4 })) continue;
    const one = spot(first);
    if (!pickBurst(second, 1000 + k, stands, view, eye, texts(view), small, one, one, first.wait)) continue;
    found++;
    expect(second.wait).toBeGreaterThanOrEqual(first.wait);
    expect(second.wait).toBeLessThanOrEqual(RAYS_WAIT);
    expect((spot(second)[axis] - view[axis]) * (one[axis] - view[axis])).toBeLessThan(0);
  }
  expect(found).toBeGreaterThanOrEqual(20);
});

it("comes on a phone from a cloud above or below the book", () => {
  for (const spot of spotsOf(PHONE, true, 0)) expect(Math.abs(spot.y - PHONE.y)).toBeGreaterThan(BOOK.tall * PHONE.scale);
});

describe("the fan", () => {
  it.each([
    ["a laptop", LAPTOP, false, 7, 11],
    ["a phone", PHONE, true, 5, 7],
  ])("has its rays on %s, no two alike, soft in strength", (_, view, small, least, most) => {
    const { all } = bursts(view, small);
    const counts = new Set<number>();
    for (const { burst } of all) {
      counts.add(burst.count);
      expect(burst.count).toBeGreaterThanOrEqual(least);
      expect(burst.count).toBeLessThanOrEqual(most);
      expect(burst.fan).toBeGreaterThanOrEqual(100 / 360);
      expect(burst.fan).toBeLessThanOrEqual(160 / 360);
      const rays = new Float32Array(MOST_RAYS * 4);
      shineRays(rays, burst, 3, view.height);
      const widths = new Set<string>();
      const lengths = new Set<string>();
      for (let i = 0; i < MOST_RAYS; i++) {
        const [way, half, length, strength] = rays.subarray(i * 4, i * 4 + 4);
        if (i >= burst.count) {
          expect(strength).toBe(0);
          continue;
        }
        expect(Math.abs(way)).toBeLessThanOrEqual(burst.fan / 2);
        expect(length).toBeGreaterThanOrEqual(0.35 * view.height - 0.5);
        expect(length).toBeLessThanOrEqual(0.6 * view.height + 0.5);
        expect(strength).toBeGreaterThan(0.1);
        expect(strength).toBeLessThanOrEqual(0.4 + 1e-6);
        widths.add(half.toFixed(4));
        lengths.add(length.toFixed(1));
      }
      expect(widths.size).toBe(burst.count);
      expect(lengths.size).toBe(burst.count);
    }
    expect(counts.size).toBeGreaterThan(2);
  });

  it("trades the strength of its rays slowly", () => {
    const [{ burst }] = bursts(LAPTOP, false).all;
    const at = (age: number) => {
      const rays = new Float32Array(MOST_RAYS * 4);
      shineRays(rays, burst, age, LAPTOP.height);
      return rays;
    };
    const [a, b, c] = [at(3), at(3 + 1 / 60), at(6)];
    let slow = 0;
    let far = 0;
    for (let i = 0; i < burst.count; i++) {
      slow = Math.max(slow, Math.abs(a[i * 4 + 3] - b[i * 4 + 3]));
      far = Math.max(far, Math.abs(a[i * 4 + 3] - c[i * 4 + 3]));
    }
    expect(slow).toBeLessThan(0.004);
    expect(far).toBeGreaterThan(0.02);
  });
});

it("lays the motes of a second burst after the first's", () => {
  const { eye, all } = bursts(LAPTOP, false);
  const [{ burst, stands }] = all;
  const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], LAPTOP.x, LAPTOP.y, eye);
  const rays = new Float32Array(MOST_RAYS * 4);
  shineRays(rays, burst, 3, LAPTOP.height);
  const into = new Float32Array(2 * MOTES.many * MOTE);
  expect(placeMotes(into, burst, rays, spot, burst.tilt, 3, 1, [], false, MOTES.many)).toBe(MOTES.many);
  expect(into.subarray(0, MOTES.many * MOTE).every((value) => value === 0)).toBe(true);
  expect(into.subarray(MOTES.many * MOTE).some((value) => value !== 0)).toBe(true);
});

it("lights fine motes in the rays, none over a text", () => {
  const { eye, all } = bursts(LAPTOP, false);
  const [{ burst, stands }] = all;
  const spot = spotOf(aSpot(), RINGS[burst.ring].sheet, burst.heap, burst.n, stands[burst.ring], LAPTOP.x, LAPTOP.y, eye);
  const rays = new Float32Array(MOST_RAYS * 4);
  shineRays(rays, burst, 3, LAPTOP.height);
  const into = new Float32Array(MOTES.many * MOTE);
  const middle = Math.atan2(spot.y - LAPTOP.y, spot.x - LAPTOP.x) / (2 * Math.PI) + burst.tilt;
  expect(placeMotes(into, burst, rays, spot, middle, 3, 1, [], false)).toBe(MOTES.many);
  let seen = 0;
  for (let i = 0; i < MOTES.many; i++) {
    const [x, y, , , width, strength] = into.subarray(i * MOTE, i * MOTE + 6);
    expect(Math.hypot(x - spot.x, y - spot.y)).toBeLessThanOrEqual(0.6 * LAPTOP.height + 1);
    expect(width).toBeLessThan(4);
    expect(strength).toBeLessThanOrEqual(1);
    if (strength > 0.1) seen++;
  }
  expect(seen).toBeGreaterThan(MOTES.many / 4);
  placeMotes(into, burst, rays, spot, middle, 3, 1, [[-1e4, -1e4, 1e4, 1e4]], false);
  for (let i = 0; i < MOTES.many; i++) expect(into[i * MOTE + 5]).toBe(0);
});

it("breaks out nowhere when the texts stand everywhere", () => {
  const all = [[0, 0, LAPTOP.width, LAPTOP.height]] as const;
  const eye = eyeOf(LAPTOP.scale, LAPTOP.width, LAPTOP.height);
  expect(pickBurst(aBurst(), 0, standing(9), LAPTOP, eye, all, false, { x: -1e4, y: -1e4 })).toBe(false);
});
