import { describe, expect, it } from "vitest";
import { headAngle, lapShare, lapSpeed, lapWay, surgeOf, surgeSpeed, surgeWay } from "./motion";
import { makeTrails } from "./trails";

const TAU = 2 * Math.PI;
const trails = makeTrails().slice(0, 300);
const turn = (angle: number) => ((angle % TAU) + TAU) % TAU;
/** How far apart two angles are, either way. */
const apart = (a: number, b: number) => Math.min(turn(a - b), turn(b - a));

describe("how a star moves", () => {
  // On a screen, whose y grows downward, a growing angle goes clockwise.
  it("goes clockwise always, at its own pace", () => {
    for (const trail of trails) {
      let before = headAngle(trail, 0, 0, null);
      for (let time = 1; time < 30; time += 1) {
        const now = headAngle(trail, time, 0, null);
        expect(turn(now - before)).toBeCloseTo(trail.pace, 6);
        before = now;
      }
    }
  });

  it("stands where the sky's time says, at any moment asked", () => {
    expect(headAngle(trails[3], 100, 0, null)).toBeCloseTo(headAngle(trails[3], 100, 0, null), 12);
    expect(headAngle(trails[3], 0, 0, null)).toBeCloseTo(turn(trails[3].head), 9);
  });

  it("runs a lap from standing to standing, fastest a third of the way", () => {
    expect(lapWay(0)).toBe(0);
    expect(lapWay(1)).toBe(1);
    expect(lapSpeed(0)).toBe(0);
    expect(lapSpeed(1)).toBe(0);
    let before = 0;
    for (let s = 0.01; s <= 1; s += 0.01) {
      expect(lapWay(s)).toBeGreaterThan(before);
      before = lapWay(s);
    }
    expect(lapSpeed(1 / 3)).toBeCloseTo(1, 6);
    expect(lapSpeed(0.2)).toBeLessThan(1);
    expect(lapSpeed(0.7)).toBeLessThan(0.5);
  });

  it("comes back into its own place after a lap, with no jump on the way", () => {
    for (const trail of trails.slice(0, 40)) {
      const lap = { start: 10, length: 4 };
      expect(apart(headAngle(trail, 14, 0, lap), headAngle(trail, 14, 0, null))).toBeLessThan(1e-9);
      expect(apart(headAngle(trail, 9, 0, lap), headAngle(trail, 9, 0, null))).toBeLessThan(1e-9);
      // Never more than its own way and the lap's in a frame: no jump, and never backwards.
      let before = headAngle(trail, 9.9, 0, lap);
      for (let time = 9.916; time < 14.2; time += 0.016) {
        const now = headAngle(trail, time, 0, lap);
        expect(turn(now - before)).toBeLessThan(0.06);
        before = now;
      }
    }
  });

  it("says how far a lap has gone", () => {
    const lap = { start: 10, length: 4 };
    expect(lapShare(lap, 9)).toBe(0);
    expect(lapShare(lap, 12)).toBe(0.5);
    expect(lapShare(lap, 20)).toBe(1);
    expect(lapShare(null, 12)).toBe(0);
  });

  it("is carried on 25 to 70 degrees by a surge, and keeps what it gained", () => {
    for (const trail of trails) {
      const by = (surgeOf(trail.seed) * 180) / Math.PI;
      expect(by).toBeGreaterThanOrEqual(25);
      expect(by).toBeLessThanOrEqual(70);
      expect(turn(headAngle(trail, 5, 1, null) - headAngle(trail, 5, 0, null))).toBeCloseTo(surgeOf(trail.seed), 6);
    }
  });

  it("surges fastest a third of the way, and rests at both ends", () => {
    expect(surgeWay(0)).toBe(0);
    expect(surgeWay(1)).toBe(1);
    expect(surgeSpeed(0)).toBe(0);
    expect(surgeSpeed(1)).toBe(0);
    expect(surgeSpeed(1 / 3)).toBeCloseTo(1, 6);
  });
});
