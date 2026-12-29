import { describe, expect, it } from "vitest";
import type { View } from "./flock";
import { aPath, BIRD, layPath, MOST_BIRDS, placeBirds, type Path } from "./flock";
import { aStirred } from "./hand";
import { aSpot, heapsOf, spotOf, type Stands } from "./heaps";
import { groupOf } from "./moments";
import { standsLater } from "./rays";
import type { Box } from "./time";
import { BOOK, eyeOf, RINGS } from "./whirl";

const LAPTOP: View = { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 };
const PHONE: View = { x: 195, y: 421.5, scale: 0.379, width: 390, height: 844 };
const NONE: Box[] = [];
const eyeFor = (view: View) => eyeOf(view.scale, view.width, view.height);

const standing = (t: number): Stands[] =>
  [0, 1, 2].map((ring) =>
    standsLater({ turn: RINGS[ring].at[0], drawn: RINGS[ring].at[1], asideX: 0, asideY: 0, carried: 0 }, ring, t),
  );

function path(k: number, view = LAPTOP, small = false, burst = false) {
  const group = groupOf(k, small);
  const into = aPath();
  layPath(into, k, group, standing(5 + 18 * k), view, eyeFor(view), NONE, small, burst);
  return into;
}

type Bird = { x: number; y: number; angle: number; size: number; pose: number; alpha: number; hidden: number };
function fly(way: Path, age: number, view = LAPTOP, keeps: Box[] = NONE, hand = aStirred()): Bird[] {
  const data = new Float32Array(MOST_BIRDS * BIRD);
  const count = placeBirds(data, 0, way, age, 1, view, eyeFor(view), keeps, hand);
  return Array.from({ length: count }, (_, i) => {
    const [x, y, angle, size, pose, alpha, hidden] = data.subarray(i * BIRD, i * BIRD + BIRD);
    return { x, y, angle, size, pose, alpha, hidden };
  });
}

const middle = (birds: Bird[]) => ({
  x: birds.reduce((sum, b) => sum + b.x, 0) / birds.length,
  y: birds.reduce((sum, b) => sum + b.y, 0) / birds.length,
});
/** How far they stand from their middle, on the mean. */
const spread = (birds: Bird[]) => {
  const c = middle(birds);
  return birds.reduce((sum, b) => sum + Math.hypot(b.x - c.x, b.y - c.y), 0) / birds.length;
};
const around = (view: View, p: { x: number; y: number }) => Math.atan2(p.y - view.y, p.x - view.x);

/** Whether a bird is in the window and clear of the closed book. */
const seenAt = (view: View, p: { x: number; y: number }) =>
  p.x > 0 && p.x < view.width && p.y > 0 && p.y < view.height &&
  !(Math.abs(p.x - view.x) < BOOK.half * view.scale && Math.abs(p.y - view.y) < BOOK.tall * view.scale);

const GROUPS = [...Array(60).keys()];
const flockAt = GROUPS.find((k) => groupOf(k, false).flock)!;
const fewAt = GROUPS.find((k) => !groupOf(k, false).flock && groupOf(k, false).count === 3)!;

describe.each([
  ["a laptop", LAPTOP, false],
  ["a phone", PHONE, true],
])("a group's way on %s", (_, view, small) => {
  it("goes clockwise with the stream, from one cloud to another", () => {
    let fromCloud = 0;
    for (const k of GROUPS) {
      const way = path(k, view, small);
      expect(way.turn).toBeGreaterThan(0.6);
      expect(way.turn).toBeLessThan(2.9);
      // Where it sets out stands a heaped cloud of one of the rings.
      const eye = eyeFor(view);
      const x = view.x + eye * Math.exp(way.from) * Math.cos(way.at);
      const y = view.y + eye * Math.exp(way.from) * Math.sin(way.at);
      const stands = standing(5 + 18 * k);
      const near = [0, 1, 2].some((ring) =>
        heapsOf(RINGS[ring].sheet).some((heap) =>
          [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some((n) => {
            const spot = spotOf(aSpot(), RINGS[ring].sheet, heap, n, stands[ring], view.x, view.y, eye);
            return Math.hypot(spot.x - x, spot.y - y) < 2;
          }),
        ),
      );
      if (near) fromCloud++;
    }
    expect(fromCloud).toBeGreaterThan(GROUPS.length * 0.8);
  });

  // DESIGN.md: 8 to 14 s in sight.
  it("lies in the window, and clear of the book, nearly all its way", () => {
    const hidden: string[] = [];
    for (const k of GROUPS) {
      const way = path(k, view, small);
      let seen = 0;
      for (let step = 1; step <= 19; step++) {
        const { x, y } = middle(fly(way, (way.lasts * step) / 20, view));
        const onPage = x > 0 && x < view.width && y > 0 && y < view.height;
        const behind = Math.abs(x - view.x) < BOOK.half * view.scale && Math.abs(y - view.y) < BOOK.tall * view.scale;
        if (onPage && !behind) seen++;
      }
      if (seen < 16) hidden.push(`group ${k}: ${seen} of 19`);
    }
    expect(hidden).toEqual([]);
  });

  it("is another place, distance, and way each time", () => {
    const ways = GROUPS.map((k) => path(k, view, small));
    for (const of of ["at", "from", "to"] as const) expect(new Set(ways.map((way) => way[of].toFixed(2))).size).toBeGreaterThan(20);
    // Some stream in toward the light, some out from it.
    expect(ways.some((way) => way.to > way.from + 0.1)).toBe(true);
    expect(ways.some((way) => way.to < way.from - 0.1)).toBe(true);
  });
});

describe("the birds on their way", () => {
  it("move smoothly, the way they head, and clockwise", () => {
    for (const k of [flockAt, fewAt]) {
      const way = path(k);
      let before = fly(way, 1);
      const faults: string[] = [];
      for (let age = 1 + 1 / 60; age < way.lasts - 1; age += 1 / 60) {
        const now = fly(way, age);
        now.forEach((bird, i) => {
          const gone = Math.hypot(bird.x - before[i].x, bird.y - before[i].y);
          if (gone > 9) faults.push(`a jump of ${gone.toFixed(1)} at ${age.toFixed(2)}`);
          const off = Math.atan2(bird.y - before[i].y, bird.x - before[i].x) - bird.angle;
          if (gone > 0.3 && Math.cos(off) <= 0.85) faults.push(`askew at ${age.toFixed(2)}`);
        });
        before = now;
      }
      expect(faults).toEqual([]);
      const [start, end] = [middle(fly(way, 1.5)), middle(fly(way, way.lasts - 1.5))];
      const gone = (around(LAPTOP, end) - around(LAPTOP, start) + 2 * Math.PI) % (2 * Math.PI);
      expect(gone).toBeGreaterThan(0.3);
      expect(gone).toBeLessThan(Math.PI * 1.3);
    }
  });

  it("are large enough to be made out on a laptop, in a flock as alone", () => {
    for (const k of GROUPS.slice(0, 30)) {
      const way = path(k);
      for (const bird of fly(way, way.lasts / 2)) expect(bird.size).toBeGreaterThanOrEqual(way.flock ? 11 : 13);
    }
  });

  it("are all of the group, 8 to 20 px across, and never in line", () => {
    for (const k of GROUPS.slice(0, 30)) {
      const way = path(k);
      const birds = fly(way, way.lasts / 2);
      expect(birds).toHaveLength(groupOf(k, false).count);
      for (const bird of birds) {
        expect(bird.size).toBeGreaterThanOrEqual(8);
        expect(bird.size).toBeLessThanOrEqual(20);
      }
      if (birds.length === 3) {
        const [a, b, c] = birds;
        // Twice the triangle's area over its longest side: how far the third is off the line.
        const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
        const longest = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y), Math.hypot(c.x - b.x, c.y - b.y));
        expect(area / longest).toBeGreaterThan(3);
      }
    }
  });

  it("a flock swells, thins, and turns as one", () => {
    const way = path(flockAt);
    const sizes = [2, 3, 4, 5, 6, 7].map((age) => spread(fly(way, age)));
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(1.2);
    // As one body: no bird is ever far from the rest.
    for (const age of [2, 4, 6]) {
      const birds = fly(way, age);
      const c = middle(birds);
      for (const bird of birds) expect(Math.hypot(bird.x - c.x, bird.y - c.y)).toBeLessThan(190);
    }
  });

  it("come out of cloud and go into one: hidden by it at the ends, and there nowhere before", () => {
    const way = path(flockAt);
    for (const bird of fly(way, 0)) expect(bird.alpha).toBe(0);
    for (const bird of fly(way, way.lasts + 2)) expect(bird.alpha).toBe(0);
    for (const bird of fly(way, 1.2)) expect(bird.hidden).toBeGreaterThan(0.5);
    for (const bird of fly(way, way.lasts / 2)) expect(bird.hidden).toBe(0);
  });

  it("are never over a text", () => {
    const way = path(flockAt);
    for (const bird of fly(way, way.lasts / 2, LAPTOP, [[-1e4, -1e4, 1e4, 1e4]])) expect(bird.alpha).toBe(0);
  });

  it("turn away from a hand that comes near", () => {
    const way = path(fewAt);
    const [bird] = fly(way, 4);
    const hand = aStirred();
    hand.wake.set([bird.x + 30, bird.y, 0, 0]);
    hand.glow[0] = 1;
    expect(fly(way, 4, LAPTOP, NONE, hand)[0].x).toBeLessThan(bird.x - 20);
  });

  it("break out in the great wave where they are seen, on a laptop most of them most of the way", () => {
    for (let k = 10000; k < 10012; k++) {
      const into = aPath();
      layPath(into, k, { ...groupOf(flockAt, false) }, standing(20), LAPTOP, eyeFor(LAPTOP), NONE, false, true);
      const birds = [1.5, 2.5, 3.5, 4.5, 5.5].flatMap((age) => fly(into, age));
      expect(birds.filter((bird) => seenAt(LAPTOP, bird)).length / birds.length).toBeGreaterThan(0.6);
    }
  });

  it("break out of the clouds by the eye and stream outward with the great wave", () => {
    const way = path(flockAt, LAPTOP, false, true);
    expect(way.from).toBeLessThan(0.15);
    expect(way.to).toBeGreaterThan(way.from + 0.6);
    const [a, b] = [middle(fly(way, 1)), middle(fly(way, 3))];
    expect(Math.hypot(b.x - LAPTOP.x, b.y - LAPTOP.y)).toBeGreaterThan(Math.hypot(a.x - LAPTOP.x, a.y - LAPTOP.y) + 40);
  });

  it("set out clear of the closed book", () => {
    for (const k of GROUPS) {
      const way = path(k);
      const r = eyeFor(LAPTOP) * Math.exp(way.from);
      const [x, y] = [r * Math.cos(way.at), r * Math.sin(way.at)];
      expect(Math.abs(x) > BOOK.half * LAPTOP.scale || Math.abs(y) > BOOK.tall * LAPTOP.scale).toBe(true);
    }
  });
});
