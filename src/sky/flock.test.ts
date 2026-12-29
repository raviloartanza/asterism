import { describe, expect, it } from "vitest";
import { BIRD, MOST_BIRDS, placeStrangers, STRANGERS_LAST } from "./flock";
import { aStirred } from "./hand";
import type { Box } from "./time";

const VIEW = { x: 720, y: 420, scale: 0.612, width: 1440, height: 900 };
const NONE: Box[] = [];

type Bird = { x: number; y: number; angle: number; size: number; pose: number; alpha: number };
function read(data: Float32Array, count: number): Bird[] {
  return Array.from({ length: count }, (_, at) => {
    const [x, y, angle, size, pose, alpha] = data.subarray(at * BIRD, at * BIRD + BIRD);
    return { x, y, angle, size, pose, alpha };
  });
}
/** A hand that rests `beside` px to the right of a bird. */
function handBy(bird: Bird, beside: number) {
  const hand = aStirred();
  hand.wake.set([bird.x + beside, bird.y, 0, 0]);
  hand.glow[0] = 1;
  return hand;
}
const around = (bird: Bird) => Math.atan2(bird.y - VIEW.y, bird.x - VIEW.x);

describe("the strangers", () => {
  const strangers = (age: number, seed = 1, hand = aStirred()) => {
    const data = new Float32Array(MOST_BIRDS * BIRD);
    return read(data, placeStrangers(data, age, seed, VIEW, NONE, hand));
  };

  it("are 5 to 9, fly one lap in about 9 s, and are gone", () => {
    for (let seed = 1; seed < 9; seed++) {
      const count = strangers(2, seed).length;
      expect(count).toBeGreaterThanOrEqual(5);
      expect(count).toBeLessThanOrEqual(9);
    }
    expect(STRANGERS_LAST).toBeGreaterThanOrEqual(8);
    expect(STRANGERS_LAST).toBeLessThanOrEqual(11);
    // One lap: the first of them has gone almost all the way round when it goes.
    let gone = 0;
    for (let age = 0.5; age < STRANGERS_LAST; age += 0.5) {
      const [a, b] = [strangers(age - 0.5)[0], strangers(age)[0]];
      gone += ((around(b) - around(a) + 2 * Math.PI) % (2 * Math.PI));
    }
    expect(gone).toBeGreaterThan(1.6 * Math.PI);
    expect(strangers(STRANGERS_LAST + 1)).toHaveLength(0);
    expect(strangers(-1)).toHaveLength(0);
  });

  it("turn away from a hand that comes near", () => {
    const [bird] = strangers(4);
    expect(strangers(4, 1, handBy(bird, 30))[0].x).toBeLessThan(bird.x - 20);
  });

  it("come in from beyond the window's edge and leave the same way, never appearing in the sky", () => {
    const views = [
      VIEW,
      { x: 195, y: 390, scale: 0.36, width: 390, height: 844 },
      { x: 400, y: 560, scale: 0.6, width: 820, height: 1180 },
    ];
    const data = new Float32Array(MOST_BIRDS * BIRD);
    for (const view of views) {
      const flight = (age: number, seed: number) => read(data, placeStrangers(data, age, seed, view, NONE, aStirred()));
      const outside = ({ x, y, size }: Bird) => x < -size || x > view.width + size || y < -size || y > view.height + size;
      for (let seed = 1; seed < 40; seed++) {
        expect(flight(0, seed).every(outside)).toBe(true);
        expect(flight(STRANGERS_LAST, seed).every(outside)).toBe(true);
        let before = flight(0, seed);
        let seen = 0;
        const faults: string[] = [];
        for (let age = 0.05; age < STRANGERS_LAST; age += 0.05) {
          const now = flight(age, seed);
          now.forEach((bird, at) => {
            // As strong all the way: nothing fades in or out where it can be seen.
            if (Math.abs(bird.alpha - 0.85) > 0.001) faults.push(`faint at ${age}`);
            if (Math.hypot(bird.x - before[at].x, bird.y - before[at].y) >= 45) faults.push(`a jump at ${age}`);
            // It flies the way it is headed.
            const off = Math.atan2(bird.y - before[at].y, bird.x - before[at].x) - bird.angle;
            if (Math.cos(off) <= 0.9) faults.push(`askew at ${age}`);
            if (!outside(bird)) seen++;
          });
          before = now;
        }
        expect(faults).toEqual([]);
        expect(seen).toBeGreaterThan(before.length * 40);
      }
    }
  });
});
