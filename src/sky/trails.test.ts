import { describe, expect, it } from "vitest";
import { makeTrails, type Trail } from "./trails";

const trails = makeTrails();

/** Trails nearer than this to one another must never meet, chart units. */
const GAP = 10;
/** The closed book, chart units: what lies wholly under it is not seen. */
const BOOK = [-370, -500, 370, 500] as const;
/**
 * What a screen shows of the sky, chart units, the pole at 0 0 (the closed book's middle, 1000
 * units to its height), and the farthest tier the styles show on it (sky.css).
 */
const SCREENS = {
  "laptop, 1440x900": { window: [-1176, -735, 1176, 735], tiers: 1 },
  "tablet upright, 820x1180": { window: [-579, -833, 579, 833], tiers: 1 },
  "tablet lying, 1180x820": { window: [-1199, -833, 1199, 833], tiers: 0 },
  "phone, 390x844": { window: [-515, -742, 515, 1485], tiers: 0 },
} as const;

const inside = (x: number, y: number, [left, top, right, bottom]: readonly number[]) =>
  x > left && x < right && y > top && y < bottom;

/** Whether any of a trail is seen beside the book once the sky has turned it by so much. */
function seen({ r, head, sweep }: Trail, window: readonly number[], turned: number) {
  for (let step = 0; step <= 16; step++) {
    const angle = head + turned - (sweep * step) / 16;
    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle);
    if (inside(x, y, window) && !inside(x, y, BOOK)) return true;
  }
  return false;
}

describe("the star trails", () => {
  it("turns 15 to 70 degrees round the pole, 1 to 2 px wide, and no two are alike", () => {
    expect(trails.length).toBeGreaterThan(400);
    for (const { sweep, width, strength, r } of trails) {
      expect((sweep * 180) / Math.PI).toBeGreaterThanOrEqual(15);
      expect((sweep * 180) / Math.PI).toBeLessThanOrEqual(70);
      expect(width).toBeGreaterThanOrEqual(1);
      expect(width).toBeLessThanOrEqual(2);
      expect(strength).toBeGreaterThan(0.2);
      expect(strength).toBeLessThanOrEqual(1);
      expect(r).toBeGreaterThan(370);
    }
    const alike = new Set(trails.map((t) => `${t.sweep.toFixed(3)} ${t.width.toFixed(2)} ${t.strength.toFixed(2)}`));
    expect(alike.size).toBeGreaterThan(trails.length * 0.98);
  });

  it("are the same every time", () => {
    expect(makeTrails()).toEqual(trails);
  });

  it("has one in five of gold and one in eight with a wash of a map colour, spread about", () => {
    const share = (test: (trail: Trail) => boolean, of = trails) => of.filter(test).length / of.length;
    for (const quarter of [0, 1, 2, 3]) {
      const here = trails.filter((t) => Math.floor(((t.head % (2 * Math.PI)) / (2 * Math.PI)) * 4) === quarter);
      expect(share((t) => t.gold, here)).toBeGreaterThan(0.14);
      expect(share((t) => t.gold, here)).toBeLessThan(0.26);
    }
    expect(share((t) => t.gold)).toBeCloseTo(0.2, 2);
    expect(share((t) => t.wash !== null)).toBeCloseTo(0.125, 2);
  });

  it("never lies one on another, however far each depth has turned", () => {
    const met: string[] = [];
    for (let i = 0; i < trails.length; i++)
      for (let j = i + 1; j < trails.length; j++) {
        const [one, other] = [trails[i], trails[j]];
        if (Math.abs(one.r - other.r) >= GAP) continue;
        // Two depths pass one another in time: they may not share a distance from the pole.
        if (one.depth !== other.depth) met.push(`${i} and ${j}: two depths at ${one.r.toFixed(0)}`);
        // One depth turns as one: they may, one behind the other.
        else {
          const between = (((one.head - other.head) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          if (between <= one.sweep || 2 * Math.PI - between <= other.sweep) met.push(`${i} and ${j}: ${one.r.toFixed(0)}`);
        }
      }
    expect(met).toEqual([]);
  });

  it.each([
    ["laptop, 1440x900", 260],
    ["tablet upright, 820x1180", 150],
    ["tablet lying, 1180x820", 220],
    ["phone, 390x844", 140],
  ] as const)("are about as many in sight on a %s as DESIGN.md says: %i", (screen, wanted) => {
    const { window, tiers } = SCREENS[screen];
    const shown = trails.filter((trail) => trail.tier <= tiers);
    for (const turned of [0, 0.7, 1.9, 3.3, 4.6]) {
      const count = shown.filter((trail) => seen(trail, window, turned)).length;
      expect(count).toBeGreaterThan(wanted * 0.85);
      expect(count).toBeLessThan(wanted * 1.15);
    }
  });

  it("is in three depths, about alike", () => {
    for (const depth of [0, 1, 2]) {
      const share = trails.filter((t) => t.depth === depth).length / trails.length;
      expect(share).toBeGreaterThan(0.25);
      expect(share).toBeLessThan(0.42);
    }
  });

  it("is uneven, as a sky is: many faint, few bright, and no ring of even steps", () => {
    const bright = trails.filter((t) => t.strength > 0.8).length / trails.length;
    const faint = trails.filter((t) => t.strength < 0.5).length / trails.length;
    expect(faint).toBeGreaterThan(0.45);
    expect(bright).toBeGreaterThan(0.05);
    expect(bright).toBeLessThan(0.2);
    // The distances from the pole in order: their steps vary, as a record's grooves do not.
    const steps = [...trails]
      .map((t) => t.r)
      .sort((a, b) => a - b)
      .map((r, at, all) => r - (all[at - 1] ?? r))
      .slice(1);
    const mean = steps.reduce((sum, s) => sum + s, 0) / steps.length;
    const spread = Math.sqrt(steps.reduce((sum, s) => sum + (s - mean) ** 2, 0) / steps.length);
    expect(spread / mean).toBeGreaterThan(0.6);
  });
});
