import { describe, expect, it } from "vitest";
import { aLaps, cometGap, COMET, drawnIn, gatherOf, quietComets, RACE, SPARK_LIFE, startComet, startRace, type Sight } from "./laps";
import { headAngle } from "./motion";
import { farAway, makeTrails, shownTrails, type View } from "./trails";

const TAU = 2 * Math.PI;
const trails = makeTrails();
const LAPTOP: View = { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 };
const PHONE: View = { x: 195, y: 285, scale: 0.38, width: 390, height: 844 };

/** The sky as a screen has it, at `time`. */
const sight = (view: View, phone = view === PHONE, time = 20): Sight => ({
  trails,
  drawn: shownTrails(trails, farAway(view), phone ? 350 : 900),
  view,
  time,
  surged: 0,
  phone,
});

/** Where a star's head is on the screen. */
function head(view: View, at: number, time: number) {
  const angle = headAngle(trails[at], time, 0, null);
  const r = trails[at].r * view.scale;
  return [view.x + r * Math.cos(angle), view.y + r * Math.sin(angle)] as const;
}

/** How far the whole circle of a star's way is inside the window, 0 to 1. */
const inSight = (view: View, at: number) => {
  const r = trails[at].r * view.scale;
  let inside = 0;
  for (let step = 0; step < 72; step++) {
    const a = (step * TAU) / 72;
    const [x, y] = [view.x + r * Math.cos(a), view.y + r * Math.sin(a)];
    if (x >= 0 && x <= view.width && y >= 0 && y <= view.height) inside++;
  }
  return inside / 72;
};

const runners = (laps: ReturnType<typeof aLaps>) => laps.list.filter((lap) => lap.kind === RACE);

describe("a race of stars", () => {
  it.each([
    ["laptop", LAPTOP, 15, 25],
    ["phone", PHONE, 10, 15],
  ])("on a %s sets off so many of the stars round the click", (_, view, least, most) => {
    for (const [x, y] of [[100, 600], [view.width - 60, 100], [view.width / 2, view.height - 50]]) {
      const laps = aLaps();
      startRace(laps, sight(view), x, y);
      const off = runners(laps);
      expect(off.length).toBeGreaterThanOrEqual(least);
      expect(off.length).toBeLessThanOrEqual(most);
      expect(new Set(off.map((lap) => lap.star)).size).toBe(off.length);
      // Most of them start near the click; a few at other distances from the pole.
      const near = off.filter((lap) => Math.hypot(head(view, lap.star, 20)[0] - x, head(view, lap.star, 20)[1] - y) <= 260);
      expect(near.length).toBeGreaterThanOrEqual(off.length / 3);
    }
  });

  it("is seen all the way round, also on a phone held upright, wherever it is set off", () => {
    for (const [x, y] of [[20, 20], [200, 820], [380, 500]]) {
      const laps = aLaps();
      startRace(laps, sight(PHONE), x, y);
      expect(runners(laps).filter((lap) => inSight(PHONE, lap.star) > 0.85).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("has each run one lap in 3 to 6 seconds, most in about 4, off within a quarter of a second", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    const off = runners(laps);
    for (const lap of off) {
      expect(lap.start).toBeGreaterThanOrEqual(20);
      expect(lap.start).toBeLessThanOrEqual(20.25);
      expect(lap.length).toBeGreaterThanOrEqual(3);
      expect(lap.length).toBeLessThanOrEqual(6);
    }
    expect(off.filter((lap) => lap.length < 4.6).length).toBeGreaterThan(off.length / 2);
    expect(Math.min(...off.map((lap) => lap.start))).toBe(20);
    // No two at one pace.
    expect(new Set(off.map((lap) => lap.length.toFixed(3))).size).toBe(off.length);
  });

  it("is never in line: half way the runners are strung out round the sky", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    const off = runners(laps);
    const gone = off.map((lap) => headAngle(trails[lap.star], 22, 0, lap) - headAngle(trails[lap.star], 22, 0, null));
    const at = gone.map((angle) => ((angle % TAU) + TAU) % TAU).sort((a, b) => a - b);
    expect(at[at.length - 1] - at[0]).toBeGreaterThan(2);
  });

  it("brings every runner back into its own place", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    for (const lap of runners(laps)) {
      const after = lap.start + lap.length + 0.5;
      const off = headAngle(trails[lap.star], after, 0, lap) - headAngle(trails[lap.star], after, 0, null);
      expect(Math.abs(Math.sin(off / 2))).toBeLessThan(1e-9);
    }
  });

  it("is one of two at most: a third takes the oldest one's place, and no star jumps", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    const first = runners(laps).map((lap) => ({ ...lap }));
    startRace(laps, sight(LAPTOP, false, 20.5), 1200, 300);
    startRace(laps, sight(LAPTOP, false, 21), 700, 850);
    const off = runners(laps);
    const lit = new Set(off.filter((lap) => lap.until > 21).map((lap) => lap.race));
    expect(lit.size).toBe(2);
    // The first race dims where it runs, and each of its stars goes on as it was going.
    for (const lap of first) {
      const now = off.find((one) => one.star === lap.star)!;
      expect(now).toMatchObject({ start: lap.start, length: lap.length, until: 21 });
    }
  });

  it("takes no star that is already running", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    startRace(laps, sight(LAPTOP, false, 20.1), 200, 500);
    expect(new Set(laps.list.map((lap) => lap.star)).size).toBe(laps.list.length);
  });

  it("forgets what has run its lap", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    startRace(laps, sight(LAPTOP, false, 40), 1200, 500);
    expect(new Set(laps.list.map((lap) => lap.race)).size).toBe(1);
  });

  it("is seeded: the same click at the same moment sets the same stars off", () => {
    const one = aLaps();
    const other = aLaps();
    startRace(one, sight(LAPTOP), 300, 300);
    startRace(other, sight(LAPTOP), 300, 300);
    expect(one.list).toEqual(other.list);
    expect(one.version).toBeGreaterThan(0);
  });
});

/** The line under the book and the name in the corner of a laptop. */
const TEXTS = [
  [410, 795, 1035, 845],
  [16, 16, 140, 56],
  [1060, 12, 1428, 66],
] as const;

describe("the light that goes with a race", () => {
  /** The light as it was sent: distance from the pole and angle in the chart, start, length. */
  const light = (laps: ReturnType<typeof aLaps>, at: number) => Array.from(laps.lights.subarray(at * 4, at * 4 + 4));

  it("sets out from where the race was set off, and goes round with it", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), LAPTOP.x, LAPTOP.y + 300);
    const [r, angle, start, length] = light(laps, 0);
    expect(r).toBeCloseTo(300 / LAPTOP.scale, 2);
    expect(angle).toBeCloseTo(Math.PI / 2, 5);
    expect(start).toBe(20);
    // About the lap of most of the stars.
    expect(length).toBeGreaterThanOrEqual(3);
    expect(length).toBeLessThanOrEqual(6);
  });

  it("is each race's own, a third taking the oldest's", () => {
    const laps = aLaps();
    for (const [at, x] of [100, 200, 300].entries()) startRace(laps, sight(LAPTOP, false, 20 + at), x, 100);
    expect(light(laps, 0)[2]).toBe(22);
    expect(light(laps, 1)[2]).toBe(21);
  });
});

describe("a comet", () => {
  it("is one of the running stars, seen as it flares, for a lap of 6 to 9 seconds with a long tail", () => {
    for (let k = 0; k < 40; k++) {
      const laps = aLaps();
      const at = startComet(laps, sight(LAPTOP), k, [[493, 144, 947, 756], ...TEXTS]);
      const [lap] = laps.list;
      expect(lap.kind).toBe(COMET);
      expect(shownTrails(trails, farAway(LAPTOP), 900)).toContain(lap.star);
      expect(lap.length).toBeGreaterThanOrEqual(6);
      expect(lap.length).toBeLessThanOrEqual(9);
      expect((lap.tail * 180) / Math.PI).toBeGreaterThanOrEqual(60);
      expect((lap.tail * 180) / Math.PI).toBeLessThanOrEqual(100);
      const flare = head(LAPTOP, lap.star, lap.start);
      expect(at).toEqual([expect.closeTo(flare[0], 6), expect.closeTo(flare[1], 6)]);
      // Where it flares is in the window, and beside the book.
      const [x, y] = at!;
      expect(x > 0 && x < 1440 && y > 0 && y < 900).toBe(true);
      expect(x > 493 && x < 947 && y > 144 && y < 756).toBe(false);
    }
  });

  it("gathers for 1.4 to 1.8 seconds before it sets off on its lap, each in its own time", () => {
    const times = new Set<string>();
    for (let k = 0; k < 60; k++) {
      const laps = aLaps();
      startComet(laps, sight(LAPTOP), k, TEXTS);
      const [lap] = laps.list;
      const gather = gatherOf(trails[lap.star].seed);
      expect(gather).toBeGreaterThanOrEqual(1.4);
      expect(gather).toBeLessThanOrEqual(1.8);
      expect(lap.start).toBeCloseTo(20 + gather, 9);
      times.add(gather.toFixed(2));
    }
    expect(times.size).toBeGreaterThan(8);
  });

  it("draws the dust in while it gathers, and lets it fly back within a second of the flare", () => {
    const laps = aLaps();
    startComet(laps, sight(LAPTOP), 1, TEXTS);
    const [lap] = laps.list;
    const gather = gatherOf(trails[lap.star].seed);
    const pull = (time: number) => drawnIn(lap, gather, time);
    expect(pull(lap.start - gather - 0.1)).toBe(0);
    expect(pull(lap.start - gather / 2)).toBeGreaterThan(0.1);
    expect(pull(lap.start - gather / 2)).toBeLessThan(0.6);
    expect(pull(lap.start)).toBeCloseTo(1, 6);
    expect(pull(lap.start + 0.35)).toBeGreaterThan(0);
    expect(pull(lap.start + 0.35)).toBeLessThan(1);
    expect(pull(lap.start + 0.9)).toBe(0);
    // Never by a step: a sixtieth of a second moves it by a few hundredths at most.
    for (let time = lap.start - gather - 0.1; time < lap.start + 1; time += 1 / 60)
      expect(Math.abs(pull(time + 1 / 60) - pull(time))).toBeLessThan(0.08);
  });

  it("is up to three at once, up to two on a phone, and then no more until one is over", () => {
    for (const [view, most] of [
      [LAPTOP, 3],
      [PHONE, 2],
    ] as const) {
      const laps = aLaps();
      let refused = 0;
      for (let k = 0; k < 12; k++) if (!startComet(laps, sight(view, view === PHONE, 20 + k / 100), k, [])) refused++;
      expect(laps.list.filter((lap) => lap.kind === COMET)).toHaveLength(most);
      expect(refused).toBeGreaterThan(0);
      expect(startComet(laps, sight(view, view === PHONE, 40), 12, [])).not.toBeNull();
    }
  });

  it("now and then sets off two, a moment apart and at different distances from the pole", () => {
    let pairs = 0;
    for (let k = 0; k < 200; k++) {
      const laps = aLaps();
      startComet(laps, sight(LAPTOP), k, TEXTS);
      if (laps.list.length === 1) continue;
      expect(laps.list).toHaveLength(2);
      pairs++;
      const [first, second] = laps.list;
      const setOff = (lap: (typeof laps.list)[number]) => lap.start - gatherOf(trails[lap.star].seed);
      expect(setOff(second) - setOff(first)).toBeGreaterThanOrEqual(0.3);
      expect(setOff(second) - setOff(first)).toBeLessThanOrEqual(0.8);
      expect(Math.abs(trails[second.star].r - trails[first.star].r) * LAPTOP.scale).toBeGreaterThanOrEqual(80);
    }
    expect(pairs).toBeGreaterThan(20);
    expect(pairs).toBeLessThan(70);
  });

  it("is kept for as long as its last sparks live, so that none goes all at once", () => {
    const laps = aLaps();
    startComet(laps, sight(LAPTOP), 2, TEXTS);
    const [lap] = laps.list;
    const over = lap.start + lap.length;
    startRace(laps, sight(LAPTOP, false, over + SPARK_LIFE - 0.1), 200, 500);
    expect(laps.list).toContain(lap);
    startRace(laps, sight(LAPTOP, false, over + SPARK_LIFE + 0.1), 200, 500);
    expect(laps.list).not.toContain(lap);
  });

  it("goes out where it is when stars are being joined, gathering or running, and only once", () => {
    const laps = aLaps();
    startComet(laps, sight(LAPTOP), 1, TEXTS);
    startRace(laps, sight(LAPTOP, false, 20.5), 200, 500);
    const version = laps.version;
    quietComets(laps, 21);
    const comets = laps.list.filter((lap) => lap.kind === COMET);
    for (const lap of comets) expect(lap.until).toBe(21);
    for (const lap of laps.list.filter((one) => one.kind === RACE)) expect(lap.until).toBe(lap.start + lap.length);
    expect(laps.version).toBeGreaterThan(version);
    const then = laps.version;
    quietComets(laps, 22);
    expect(comets[0].until).toBe(21);
    expect(laps.version).toBe(then);
    expect(drawnIn(comets[0], gatherOf(trails[comets[0].star].seed), 23)).toBe(0);
  });

  it.each([
    ["laptop", LAPTOP, TEXTS, [493, 144, 947, 756]],
    ["phone", PHONE, [[20, 610, 370, 760], [12, 16, 160, 56], [330, 12, 378, 60]], [55, 95, 335, 475]],
  ] as const)("on a %s flares clear of the book and the texts, on a way that is mostly seen", (_, view, texts, book) => {
    let made = 0;
    for (let k = 0; k < 60; k++) {
      const laps = aLaps();
      const at = startComet(laps, sight(view), k, [book, ...texts]);
      if (!at) continue;
      made++;
      for (const [left, top, right, bottom] of [book, ...texts])
        expect(at[0] > left && at[0] < right && at[1] > top && at[1] < bottom).toBe(false);
      const r = trails[laps.list[0].star].r * view.scale;
      let seen = 0;
      for (let step = 0; step < 360; step++) {
        const a = (step * TAU) / 360;
        const [x, y] = [view.x + r * Math.cos(a), view.y + r * Math.sin(a)];
        const inside = x >= 0 && x <= view.width && y >= 0 && y <= view.height;
        const under = x > book[0] && x < book[2] && y > book[1] && y < book[3];
        if (inside && !under) seen++;
      }
      expect(seen / 360).toBeGreaterThanOrEqual(0.4);
    }
    expect(made).toBeGreaterThan(55);
  });

  it("is not made of a star that races", () => {
    const laps = aLaps();
    startRace(laps, sight(LAPTOP), 200, 500);
    startComet(laps, sight(LAPTOP), 3, TEXTS);
    expect(new Set(laps.list.map((lap) => lap.star)).size).toBe(laps.list.length);
  });

  it("comes every 4 to 8 seconds, on a phone 5 to 10, behind the open book about every 30, seeded", () => {
    for (let k = 0; k < 200; k++) {
      expect(cometGap(k, false, false)).toBeGreaterThanOrEqual(4);
      expect(cometGap(k, false, false)).toBeLessThanOrEqual(8);
      expect(cometGap(k, true, false)).toBeGreaterThanOrEqual(5);
      expect(cometGap(k, true, false)).toBeLessThanOrEqual(10);
      expect(cometGap(k, false, true)).toBeGreaterThan(24);
      expect(cometGap(k, false, true)).toBeLessThan(36);
      expect(cometGap(k, false, false)).toBe(cometGap(k, false, false));
    }
    expect(new Set([0, 1, 2, 3].map((k) => cometGap(k, false, false))).size).toBe(4);
  });
});
