import { describe, expect, it } from "vitest";
import { farAway, makeTrails, onEveryScreen, shownTrails, SHINES, starsFor } from "./trails";

const TAU = 2 * Math.PI;
const trails = makeTrails();
/** The farthest corner from the pole on each window, chart units: laptop, phone, very wide, very low. */
const FAR = { laptop: 1390, phone: 1560, wide: 1900, low: 3500 };

const share = <T,>(list: readonly T[], test: (one: T) => boolean) => list.filter(test).length / list.length;

describe("the stars of the sky", () => {
  it("are one seeded list, the same every time", () => {
    expect(makeTrails()).toEqual(trails);
  });

  it("each runs at a pace of its own: one turn in 1 to 5 minutes, no two alike", () => {
    for (const { pace } of trails) {
      expect(pace).toBeGreaterThanOrEqual(TAU / 300);
      expect(pace).toBeLessThanOrEqual(TAU / 60);
    }
    expect(new Set(trails.map((t) => t.pace)).size).toBe(trails.length);
    // Great differences of speed: a good many slow, a good many fast.
    expect(share(trails, (t) => t.pace < TAU / 200)).toBeGreaterThan(0.15);
    expect(share(trails, (t) => t.pace > TAU / 100)).toBeGreaterThan(0.15);
  });

  it("each stands at a distance of its own from the pole, none hidden whole under the book", () => {
    expect(new Set(trails.map((t) => t.r)).size).toBe(trails.length);
    for (const { r } of trails) expect(r).toBeGreaterThan(390);
  });

  it("draws the way it has gone: a faster star a longer trail", () => {
    for (const { sweep, pace } of trails) {
      expect(sweep / pace).toBeGreaterThan(9);
      expect(sweep / pace).toBeLessThan(16);
    }
  });

  it("are many faint, some middling, and about 25 in 900 that shine, 0.6 to 2.6 px wide", () => {
    const drawn = shownTrails(trails, FAR.laptop, 900).map((at) => trails[at]);
    for (const { strength, width } of trails) {
      expect(strength).toBeGreaterThanOrEqual(0.05);
      expect(strength).toBeLessThanOrEqual(1);
      expect(width).toBeGreaterThanOrEqual(0.6);
      expect(width).toBeLessThanOrEqual(2.6);
    }
    const shine = drawn.filter((t) => t.strength >= SHINES).length;
    expect(shine).toBeGreaterThan(18);
    expect(shine).toBeLessThan(34);
    expect(share(drawn, (t) => t.strength < 0.3)).toBeGreaterThan(0.65);
    expect(share(drawn, (t) => t.strength >= 0.3 && t.strength < SHINES)).toBeGreaterThan(0.1);
  });

  it("are in the colours of real stars: three in ten blue, four white, two yellow, one orange", () => {
    [0.3, 0.4, 0.2, 0.1].forEach((part, hue) => expect(share(trails, (t) => t.hue === hue)).toBeCloseTo(part, 1));
    // One in six has a wash of a map colour by day, all four of them.
    expect(share(trails, (t) => t.wash !== null)).toBeCloseTo(1 / 6, 1);
    for (const wash of [0, 1, 2, 3]) expect(trails.some((t) => t.wash === wash)).toBe(true);
  });

  it("gives a smaller screen the front of the same list, with the same mix of bright and faint", () => {
    const laptop = shownTrails(trails, FAR.laptop, 900);
    for (const count of [350, 500]) {
      const front = shownTrails(trails, FAR.laptop, count);
      expect(front).toEqual(laptop.slice(0, count));
      const bright = share(front, (at) => trails[at].strength >= SHINES);
      expect(bright).toBeGreaterThan(0.015);
      expect(bright).toBeLessThan(0.045);
    }
  });

  it("has enough for every window, and none beyond what a window can see", () => {
    for (const far of Object.values(FAR)) {
      const drawn = shownTrails(trails, far, 900);
      expect(drawn).toHaveLength(900);
      for (const at of drawn) expect(trails[at].r).toBeLessThanOrEqual(far);
      expect([...drawn].sort((a, b) => a - b)).toEqual(drawn);
    }
  });

  it("has stars that every screen draws, for the first paint", () => {
    const every = onEveryScreen(trails);
    expect(every.length).toBeGreaterThan(100);
    for (const far of Object.values(FAR)) {
      const phone = new Set(shownTrails(trails, far, 350));
      for (const at of every) if (trails[at].r <= far) expect(phone.has(at)).toBe(true);
    }
  });

  it("measures how far a window's farthest corner is from the pole", () => {
    // The pole at 720 450 on a window of 1440 by 900, half a px to a unit.
    expect(farAway({ x: 720, y: 450, scale: 0.5, width: 1440, height: 900 })).toBeCloseTo(Math.hypot(1440, 900), 0);
    expect(farAway({ x: 200, y: 300, scale: 1, width: 400, height: 800 })).toBeCloseTo(Math.hypot(200, 500), 0);
  });

  it("draws about 900 on a laptop, 500 on a tablet, and 350 on a phone, held either way", () => {
    expect(starsFor(1440, 900, false)).toBe(900);
    expect(starsFor(2560, 1080, false)).toBe(900);
    expect(starsFor(1024, 768, false)).toBe(900);
    expect(starsFor(820, 1180, true)).toBe(500);
    expect(starsFor(1180, 820, true)).toBe(500);
    expect(starsFor(390, 844, true)).toBe(350);
    expect(starsFor(320, 568, true)).toBe(350);
    expect(starsFor(844, 390, true)).toBe(350);
  });
});
