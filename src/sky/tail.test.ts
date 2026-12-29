import { describe, expect, it } from "vitest";
import { chance } from "./chance";
import { COMET, DIMS_IN, gatherOf, RACE, type Lap } from "./laps";
import { lapShare, lapWay, surgeOf } from "./motion";
import { headAt, lightAt, reachOf, SINKS, sparkAt, tailAt, type Tail } from "./tail";
import { makeTrails, PHONE_LIFT, type Trail } from "./trails";

const TAU = 2 * Math.PI;
const trails = makeTrails();
/** Far finer than a screen's frames. */
const DT = 1 / 120;
/** How bright a place of a tail is, at these strengths. */
const LEVELS = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 0.95];
/** Every moment of many whole laps: longer than a test is given where nothing is said. */
const LONG = 60_000;

type Flight = { trail: Trail; lap: Lap; lift: number };

/** So many flights, seeded: a star of any strength and pace, a lap of any time, a tail of any
    length, setting off at any moment of the sky. */
function flights(kind: typeof COMET | typeof RACE, many = 40): Flight[] {
  const next = chance(kind === COMET ? 11 : 13);
  return Array.from({ length: many }, (_, at) => {
    const trail = trails[Math.floor(next() * trails.length)];
    const length = kind === COMET ? 6 + 3 * next() : 3 + 3 * next();
    const start = 4 + 200 * next();
    const tail = kind === COMET ? ((60 + 40 * next()) * Math.PI) / 180 : 0;
    return {
      trail,
      lap: { kind, star: 0, start, length, tail, race: kind === COMET ? 0 : 1, until: start + length },
      lift: at % 3 ? 1 : PHONE_LIFT,
    };
  });
}

/** Where the head stands, counted on without end. */
const headOf = ({ trail, lap }: Flight, time: number) => trail.head + trail.pace * time + TAU * lapWay(lapShare(lap, time));

/** The times of a flight, from before it gathers to after it is a star again. */
function* times({ trail, lap }: Flight) {
  const from = lap.start - (lap.kind === COMET ? gatherOf(trail.seed) : 0) - 0.3;
  for (let time = from; time < lap.start + lap.length + 0.3; time += DT) yield time;
}

/** How far behind the head the light is at least this strong; -1 where it is nowhere. */
function reachAt(tail: Tail, level: number, strength: number, lift: number) {
  if (lightAt(tail, 0, strength, lift) < level) return -1;
  let near = 0;
  let far = reachOf(tail) + 0.01;
  for (let i = 0; i < 30; i++) {
    const middle = (near + far) / 2;
    if (lightAt(tail, middle, strength, lift) >= level) near = middle;
    else far = middle;
  }
  return near;
}

/** The farthest any part of a flight moves against the turning from one moment to the next,
    radians: of its far end at any time, and of every place of a given brightness from when it
    sets out. Before that there is no tail: the star's own trail lights up as it draws in. */
function backward(flight: Flight, change: (lap: Lap, time: number) => Lap = (lap) => lap) {
  const { trail, lift } = flight;
  const worst = { end: 0, light: 0 };
  let end = -Infinity;
  const was = LEVELS.map(() => -Infinity);
  for (const time of times(flight)) {
    const tail = tailAt(change(flight.lap, time), trail, time);
    const head = headOf(flight, time);
    worst.end = Math.max(worst.end, end - (head - reachOf(tail)));
    end = head - reachOf(tail);
    LEVELS.forEach((level, at) => {
      const reach = reachAt(tail, level, trail.strength, lift);
      // A level that comes up anew comes up at the head.
      if (reach >= 0 && time > flight.lap.start) worst.light = Math.max(worst.light, was[at] - (head - reach));
      was[at] = reach >= 0 ? head - reach : -Infinity;
    });
  }
  return worst;
}

/** The greatest change from one moment to the next: of the light at a given way behind the head,
    and of the length of it. */
function steps(flight: Flight, change: (lap: Lap, time: number) => Lap = (lap) => lap) {
  const { trail, lift } = flight;
  let light = 0;
  let length = 0;
  let head = 0;
  const places = Array.from({ length: 90 }, (_, i) => i / 30);
  let before: number[] | null = null;
  let long = 0;
  let glow: ReturnType<typeof headAt> | null = null;
  for (const time of times(flight)) {
    const tail = tailAt(change(flight.lap, time), trail, time);
    const now = places.map((d) => lightAt(tail, d, trail.strength, lift));
    const looks = headAt(change(flight.lap, time), trail.seed, time);
    if (before) {
      now.forEach((value, i) => (light = Math.max(light, Math.abs(value - before![i]))));
      length = Math.max(length, Math.abs(reachOf(tail) - long));
      for (const part of ["lapping", "comet", "swell", "tremble", "flare"] as const)
        head = Math.max(head, Math.abs(looks[part] - glow![part]));
    }
    [before, long, glow] = [now, reachOf(tail), looks];
  }
  return { light, length, head };
}

describe.each([
  ["a comet", COMET],
  ["a runner of a race", RACE],
] as const)("the tail of %s", (_, kind) => {
  it("never runs against the turning: not its far end, and no place of any brightness", () => {
    for (const flight of flights(kind)) {
      const { end, light } = backward(flight);
      expect(end).toBeLessThan(1e-9);
      expect(light).toBeLessThan(1e-6);
    }
  }, LONG);

  it("does not either where it is put out on its way, as when stars are being joined", () => {
    for (const flight of flights(kind, 30)) {
      const at = flight.lap.start - 1 + flight.lap.length * flight.trail.seed;
      const quieted = (lap: Lap, time: number) => (time >= at ? { ...lap, until: at } : lap);
      const { end, light } = backward(flight, quieted);
      expect(end).toBeLessThan(1e-9);
      expect(light).toBeLessThan(1e-6);
      expect(steps(flight, quieted).light).toBeLessThan(0.12);
    }
  }, LONG);

  it("has nothing of it there or gone all at once", () => {
    for (const flight of flights(kind)) {
      const { light, length, head } = steps(flight);
      // The soft far end passing a place at the fastest changes it by so much, and no more.
      expect(light).toBeLessThan(0.12);
      // No faster than the head at its fastest.
      expect(length).toBeLessThan((flight.trail.pace + (TAU * 1.8) / flight.lap.length) * DT + 0.01);
      expect(head).toBeLessThan(0.16);
    }
  }, LONG);

  it("leaves the star as it was, with its own trail, and no hand-over to be seen", () => {
    for (const flight of flights(kind)) {
      const { trail, lap, lift } = flight;
      const over = lap.start + lap.length;
      const last = tailAt(lap, trail, over - 1e-4);
      const after = tailAt(null, trail, over + 1e-4);
      expect(reachOf(last)).toBeCloseTo(trail.sweep, 3);
      for (let d = 0; d < trail.sweep + 0.5; d += 0.02)
        expect(lightAt(last, d, trail.strength, lift)).toBeCloseTo(lightAt(after, d, trail.strength, lift), 2);
    }
  });
});

describe("a comet's tail", () => {
  it("unrolls from the place the star set out from: its far end waits there, or moves on", () => {
    for (const flight of flights(COMET)) {
      const { trail, lap } = flight;
      const endAt = (time: number) => headOf(flight, time) - reachOf(tailAt(lap, trail, time));
      // What is left of its own trail after it drew in: the place it sets out from.
      const from = endAt(lap.start);
      expect(headOf(flight, lap.start) - from).toBeCloseTo(0.2 * trail.sweep, 6);
      // A moment on, the head has run and the far end has hardly left.
      const soon = lap.start + 0.15 * lap.length;
      expect(endAt(soon) - from).toBeGreaterThanOrEqual(0);
      expect(endAt(soon) - from).toBeLessThan(0.75 * (headOf(flight, soon) - from));
    }
  });

  it("keeps its length while its light sinks from the far end to the head over the last 2 s", () => {
    expect(SINKS).toBe(2);
    // Where the star's own trail is short, the light that sinks is told apart from it.
    const told = flights(COMET, 120).filter(({ trail, lap }) => trail.sweep < 0.45 * lap.tail);
    expect(told.length).toBeGreaterThan(20);
    for (const flight of told) {
      const { trail, lap, lift } = flight;
      const begins = lap.start + lap.length - SINKS;
      // As bright as far back as three quarters of it, until the sinking begins.
      const d = 0.75 * lap.tail;
      expect(reachOf(tailAt(lap, trail, begins))).toBeGreaterThan(0.99 * lap.tail);
      expect(lightAt(tailAt(lap, trail, begins), d, trail.strength, lift)).toBeGreaterThan(0.2);
      let was = Infinity;
      /** When the light at a way behind the head has fallen to a twentieth. */
      const gone = [0.9, 0.5, 0.2].map(() => 0);
      for (let time = begins; time <= lap.start + lap.length; time += DT) {
        const tail = tailAt(lap, trail, time);
        expect(tail.lap).toBeGreaterThan(0.99 * lap.tail);
        const own = tailAt(null, trail, time);
        [0.9, 0.5, 0.2].forEach((share, i) => {
          const more = lightAt(tail, share * lap.tail, trail.strength, lift) - lightAt(own, share * lap.tail, trail.strength, lift);
          if (!gone[i] && more < 0.05) gone[i] = time;
        });
        const lit = lightAt(tail, 0.4 * lap.tail, trail.strength, lift);
        expect(lit).toBeLessThanOrEqual(was + 1e-9);
        was = lit;
      }
      // The far end goes first, then the middle, then near the head.
      expect(gone[0]).toBeGreaterThan(begins);
      expect(gone[1]).toBeGreaterThan(gone[0]);
      expect(gone[2]).toBeGreaterThan(gone[1]);
    }
  });

  it("sheds its sparks only where there is light", () => {
    const next = chance(5);
    for (const flight of flights(COMET, 40)) {
      const { trail, lap, lift } = flight;
      let shed = 0;
      for (let i = 0; i < 400; i++) {
        const born = lap.start + next() * lap.length;
        const spark = sparkAt(lap, trail, born, next(), next());
        if (spark.strength <= 0) continue;
        shed++;
        expect(spark.back).toBeGreaterThanOrEqual(0);
        expect(lightAt(tailAt(lap, trail, born), spark.back, trail.strength, lift)).toBeGreaterThan(0);
      }
      expect(shed).toBeGreaterThan(300);
      // None once the light is gone, and ever fainter as it sinks.
      expect(sparkAt(lap, trail, lap.start + lap.length, 0.3, 0.3).strength).toBe(0);
      expect(sparkAt(lap, trail, lap.start + lap.length - 0.4, 0.3, 0.3).strength).toBeLessThan(0.5);
      expect(sparkAt(lap, trail, lap.start + lap.length - SINKS - 0.4, 0.3, 0.3)).toEqual({ back: 0, strength: 1 });
    }
  });

  it("is put out within a moment where the sky quiets it, its own trail left", () => {
    for (const { trail, lap, lift } of flights(COMET, 20)) {
      const at = lap.start + 1;
      const tail = tailAt({ ...lap, until: at }, trail, at + DIMS_IN);
      const own = tailAt(null, trail, at);
      // Its own trail stays as far as it has grown back, and nothing of the lap's light.
      expect(lightAt(tail, 0.6 * lap.tail, trail.strength, lift)).toBeLessThanOrEqual(lightAt(own, 0.6 * lap.tail, trail.strength, lift) + 1e-9);
    }
  });
});

describe("a trail drawn out as the sky surges", () => {
  it("is up to twice as long, and never grows faster than the surge carries its star", () => {
    const next = chance(29);
    let most = 0;
    for (let run = 0; run < 200; run++) {
      const trail = trails[Math.floor(next() * trails.length)];
      let surged = 0;
      let trailing = 0;
      let end = -Infinity;
      for (let step = 0; step < 300; step++) {
        const by = next() < 0.3 ? 0 : 0.03 * next();
        surged += by;
        // The sky lets it grow by no more than it went on, and lets it go as it likes (sky.ts).
        trailing = next() < 0.02 ? trailing * next() : trailing + by;
        const tail = tailAt(null, trail, step / 60, trailing);
        const head = trail.head + (trail.pace * step) / 60 + surged * surgeOf(trail.seed);
        expect(head - reachOf(tail)).toBeGreaterThanOrEqual(end - 1e-9);
        end = head - reachOf(tail);
        expect(reachOf(tail)).toBeGreaterThanOrEqual(trail.sweep);
        expect(reachOf(tail)).toBeLessThanOrEqual(2 * trail.sweep + 1e-9);
        most = Math.max(most, reachOf(tail) / trail.sweep);
      }
    }
    expect(most).toBeGreaterThan(1.9);
  });
});
