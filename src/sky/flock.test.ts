import { describe, expect, it } from "vitest";
import { aFlock, BIRD, MOST_BIRDS, placeFlock, placeStrangers, STRANGERS_LAST } from "./flock";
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
function birds(
  count: number,
  time: number,
  change: Partial<ReturnType<typeof aFlock>> = {},
  keep = NONE,
  hand = aStirred(),
  wave = -1,
) {
  const data = new Float32Array(MOST_BIRDS * BIRD);
  const flock = { ...aFlock(), count, ...change };
  return read(data, placeFlock(data, flock, time, VIEW, keep, hand, wave));
}
/** A hand that rests `beside` px to the right of a bird. */
function handBy(bird: Bird, beside: number) {
  const hand = aStirred();
  hand.wake.set([bird.x + beside, bird.y, 0, 0]);
  hand.glow[0] = 1;
  return hand;
}
const around = (bird: Bird) => Math.atan2(bird.y - VIEW.y, bird.x - VIEW.x);
const away = (bird: Bird) => Math.hypot(bird.x - VIEW.x, bird.y - VIEW.y);

describe("the flock of page birds", () => {
  it("has one bird for each filled page, at most 60", () => {
    expect(birds(0, 3)).toHaveLength(0);
    expect(birds(7, 3)).toHaveLength(7);
    expect(birds(90, 3)).toHaveLength(60);
  });

  it("circles the book clockwise, a turn in 40 to 80 s", () => {
    const [before, after] = [birds(60, 10), birds(60, 11)];
    before.forEach((bird, at) => {
      // Screen angles grow clockwise.
      const turned = ((around(after[at]) - around(bird) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      const turn = (2 * Math.PI) / turned;
      expect(turn).toBeGreaterThan(35);
      expect(turn).toBeLessThan(95);
    });
  });

  it("is 8 to 20 px across, at several distances, and never in line", () => {
    const flock = birds(30, 5);
    for (const bird of flock) {
      expect(bird.size).toBeGreaterThanOrEqual(8);
      expect(bird.size).toBeLessThanOrEqual(20);
      // High over the book: clear of where it stands.
      expect(away(bird)).toBeGreaterThan(VIEW.scale * 380);
    }
    const distances = flock.map(away);
    expect(Math.max(...distances) - Math.min(...distances)).toBeGreaterThan(150);
    flock.forEach((one, at) =>
      flock.slice(at + 1).forEach((other) => expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(4)),
    );
    // No three of the first of them on one line.
    const [a, b, c] = flock;
    expect(Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))).toBeGreaterThan(50);
  });

  it("glides mostly, its wings still, and beats them now and then", () => {
    let beating = 0;
    let seen = 0;
    for (let time = 0; time < 40; time += 0.1)
      for (const bird of birds(8, time)) {
        seen++;
        if (bird.pose > 0) beating++;
      }
    expect(beating / seen).toBeGreaterThan(0.05);
    expect(beating / seen).toBeLessThan(0.3);
  });

  it("is never over a text", () => {
    const [bird] = birds(1, 12);
    const text: Box = [bird.x - 40, bird.y - 10, bird.x + 40, bird.y + 10];
    expect(birds(1, 12, {}, [text])[0].alpha).toBe(0);
    expect(birds(1, 12)[0].alpha).toBeGreaterThan(0.5);
  });

  it("is joined by new birds that fly out of the book, one after another", () => {
    const arriving = (since: number) => birds(5, 20 + since, { from: 2, since: 20 });
    // As the book closes they are still behind it, in its middle.
    for (const bird of arriving(0).slice(2)) expect(away(bird)).toBeLessThan(40);
    // The old two are where they would be.
    expect(away(arriving(0)[0])).toBeCloseTo(away(birds(5, 20)[0]), 3);
    // The second sets off after the first.
    expect(away(arriving(0.05)[2])).toBeGreaterThan(away(arriving(0.05)[3]) - 1);
    // Each is in its place after about 1.2 s of its own.
    const home = arriving(1.5);
    birds(5, 21.5).forEach((bird, at) => expect(Math.hypot(bird.x - home[at].x, bird.y - home[at].y)).toBeLessThan(1));
  });

  it("grows out of the haze when pages are newly counted, and goes back into it, never at once", () => {
    const at = (time: number, was: number, count: number) =>
      birds(count, time, { was, changed: 10 }).map((bird) => bird.alpha);
    expect(at(10.05, 4, 10).slice(4).every((alpha) => alpha < 0.1)).toBe(true);
    expect(at(10.05, 4, 10).slice(0, 4).every((alpha) => alpha > 0.8)).toBe(true);
    expect(at(10.8, 4, 10)[9]).toBeGreaterThan(0.2);
    expect(at(10.8, 4, 10)[9]).toBeLessThan(0.7);
    expect(at(11.7, 4, 10)[9]).toBeCloseTo(0.9);
    // Fewer: those no longer counted thin out, and only then are gone.
    expect(at(10.05, 10, 4)).toHaveLength(10);
    expect(at(10.05, 10, 4)[9]).toBeGreaterThan(0.8);
    expect(at(10.8, 10, 4)[9]).toBeLessThan(0.7);
    expect(at(11.7, 10, 4)).toHaveLength(4);
  });

  it("flies off as a new book is started", () => {
    const here = birds(4, 9);
    const half = birds(4, 9, { gone: 0.5 });
    half.forEach((bird, at) => expect(away(bird)).toBeGreaterThan(away(here[at]) + 50));
    for (const bird of birds(4, 9, { gone: 1 })) expect(bird.alpha).toBe(0);
  });

  it("turns away from a hand that comes near, beating its wings, and not from one far off", () => {
    const [bird] = birds(1, 12);
    const [fled] = birds(1, 12, {}, NONE, handBy(bird, 30));
    expect(fled.x).toBeLessThan(bird.x - 20);
    expect(fled.pose).toBeGreaterThan(0);
    const [left] = birds(1, 12, {}, NONE, handBy(bird, 400));
    expect(left.x).toBeCloseTo(bird.x, 3);
    expect(left.pose).toBe(bird.pose);
  });

  it("takes wing at the wave of gold, and settles again", () => {
    const rest = birds(12, 30);
    birds(12, 30, {}, NONE, aStirred(), 1.5).forEach((bird, at) => {
      expect(bird.pose).toBeGreaterThan(0);
      expect(away(bird)).toBeGreaterThan(away(rest[at]) + 15);
    });
    for (const wave of [0, 3])
      birds(12, 30, {}, NONE, aStirred(), wave).forEach((bird, at) => expect(bird.x).toBeCloseTo(rest[at].x, 3));
  });
});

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

  it("turn away from a hand as the flock does", () => {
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

describe("a page bird that a text hid", () => {
  it("is gone at once and comes back over a moment, not at once", () => {
    const flock = { ...aFlock(), count: 3 };
    const data = new Float32Array(MOST_BIRDS * BIRD);
    const seen = (time: number, keeps: Box[]) => {
      placeFlock(data, flock, time, VIEW, keeps, aStirred(), -1);
      return data[5];
    };
    const everywhere: Box[] = [[0, 0, 1440, 900]];
    expect(seen(10, [])).toBeCloseTo(0.9);
    expect(seen(10.02, everywhere)).toBe(0);
    // The text goes: the bird does not pop.
    expect(seen(10.1, [])).toBeLessThan(0.25);
    const halfway = seen(10.4, []);
    expect(halfway).toBeGreaterThan(0.2);
    expect(halfway).toBeLessThan(0.8);
    expect(seen(11.2, [])).toBeCloseTo(0.9);
  });
});
