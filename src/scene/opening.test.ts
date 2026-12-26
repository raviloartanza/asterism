import { describe, expect, it } from "vitest";
import { createRun, openingScore, reachedAt, type Moment } from "./opening";

const times = { gilding: 900, clasp: 320, cover: 1500, handover: 200, closing: 1300 };
const score = openingScore(times);
/** The moment the clasp starts to give. */
const start = score.clasp;
const copy = (moment: Moment) => ({ ...moment });
const at = (ms: number) => copy(score.at(ms));

describe("the opening", () => {
  it("begins as the closed book, nothing of the figure in gold", () => {
    expect(at(0)).toEqual({ wave: 0, clasp: 0, cover: 0, camera: 0, turned: 0, lift: 0, glow: 0, arrive: 0, leave: 0, exact: 0 });
  });

  it("runs the wave from the first star to the last before anything else moves", () => {
    const halfway = at(times.gilding / 2);
    expect(halfway.wave).toBeGreaterThan(0.4);
    expect(halfway.wave).toBeLessThan(1);
    expect(halfway.clasp).toBe(0);
    expect(at(times.gilding).wave).toBeGreaterThan(1);
    expect(start).toBeGreaterThanOrEqual(times.gilding);
  });

  it("lets the clasp go first, and then the cover", () => {
    const early = at(start + 150);
    expect(early.clasp).toBeGreaterThan(0.2);
    expect(early.cover).toBe(0);
    expect(at(start + times.clasp).clasp).toBe(1);
  });

  it("takes the clasp and the cover 1,500 ms together, and the hand-over after them", () => {
    expect(score.total).toBe(start + times.cover + times.handover);
    const arrived = at(score.total - times.handover);
    expect(arrived).toMatchObject({ clasp: 1, cover: 1, camera: 1, turned: 1, lift: 0, glow: 0, arrive: 1, exact: 0 });
    expect(at(score.total).exact).toBe(1);
  });

  it("lasts about three seconds the first time", () => {
    expect(score.total).toBeGreaterThan(2400);
    expect(score.total).toBeLessThan(3200);
  });

  it("has its light strongest at a third of the cover's way", () => {
    let best = 0;
    let when = 0;
    let open = 0;
    let shut = score.total;
    for (let ms = start; ms <= score.total; ms += 5) {
      const moment = score.at(ms);
      if (moment.glow > best) [best, when] = [moment.glow, ms];
      if (!open && moment.cover > 0) open = ms;
      if (shut === score.total && moment.cover === 1) shut = ms;
    }
    expect(best).toBeCloseTo(1, 1);
    expect(Math.abs((when - open) / (shut - open) - 1 / 3)).toBeLessThan(0.08);
  });

  it("lifts the second leaf and lets it fall back", () => {
    let high = 0;
    for (let ms = start; ms <= score.total; ms += 10) high = Math.max(high, score.at(ms).lift);
    expect(high).toBeGreaterThan(0.15);
    expect(high).toBeLessThan(0.4);
    expect(at(score.total).lift).toBe(0);
  });

  it("never goes back on itself while it opens", () => {
    let before = at(0);
    for (let ms = 10; ms <= score.total; ms += 10) {
      const now = at(ms);
      for (const key of ["wave", "clasp", "cover", "camera", "turned", "arrive", "leave", "exact"] as const) {
        expect(now[key], `${key} at ${ms}`).toBeGreaterThanOrEqual(before[key] - 1e-9);
      }
      before = now;
    }
  });

  it("is a function of the time alone, placed in any order", () => {
    const moments = [1800, 120, score.total, 0, 2200, 950, 1800, 40].map((ms) => [ms, at(ms)] as const);
    const fresh = openingScore(times);
    for (const [ms, moment] of moments) expect(copy(fresh.at(ms)), `at ${ms}`).toEqual(moment);
  });

  it("says when the wave reaches a share of the figure", () => {
    for (const share of [0, 0.25, 0.6, 1]) {
      expect(score.at(reachedAt(share, times.gilding)).wave).toBeCloseTo(share, 2);
    }
  });
});

/** So much time gone by, in frames no longer than a run counts. */
const walk = (run: ReturnType<typeof createRun>, ms: number) => {
  for (let left = ms; left > 0; left -= 100) run.step(Math.min(100, left));
};

describe("a run of the opening", () => {
  it("starts at the first star for a new figure, and at the clasp for a book that has its gold", () => {
    expect(createRun(score, "open", { gilded: false }).time).toBe(0);
    expect(createRun(score, "open", { gilded: true }).time).toBe(start);
  });

  it("goes on by the time that passes, and ends at the open book", () => {
    const run = createRun(score, "open", { gilded: false });
    run.step(1000);
    expect(run.time).toBe(1000);
    expect(run.done).toBe(false);
    for (let frame = 0; frame < 3; frame++) run.step(1000);
    expect(run.time).toBe(score.total);
    expect(run.done).toBe(true);
  });

  it("counts a longer gap than a second as one, so a tab put aside does not skip the movement", () => {
    const run = createRun(score, "open", { gilded: false });
    run.step(60_000);
    expect(run.time).toBe(1000);
  });

  it.each([0, 400, 1000, 1500, 2000, 2600])("jumps to its end when cut short at %i ms", (ms) => {
    const run = createRun(score, "open", { gilded: false });
    walk(run, ms);
    run.finish();
    expect([run.time, run.done]).toEqual([score.total, true]);
  });

  it("closes back to the closed book with its gold, a little sooner than it opened", () => {
    const run = createRun(score, "close", { gilded: true });
    expect(run.time).toBe(score.total);
    let taken = 0;
    while (!run.done) {
      run.step(10);
      taken += 10;
    }
    expect(run.time).toBe(start);
    expect(taken).toBeLessThan(score.total - start);
    expect(Math.abs(taken - times.closing)).toBeLessThanOrEqual(10);
  });

  it("sets off at once when closing, past the still tail of the opening, and settles", () => {
    const run = createRun(score, "close", { gilded: true });
    const gone = () => (score.total - run.time) / (score.total - start);
    for (let t = 0; t < times.closing / 4; t += 5) run.step(5);
    expect(gone()).toBeGreaterThan(0.33);
    for (let t = 0; t < times.closing / 2; t += 5) run.step(5);
    expect(gone()).toBeLessThan(0.89);
  });

  it.each([1000, 1400, 1900, 2600])("turns round at %i ms and closes from there", (ms) => {
    const run = createRun(score, "open", { gilded: false });
    walk(run, ms);
    run.turn("close");
    expect(run.time).toBe(ms);
    run.step(100);
    expect(run.time).toBeLessThan(ms);
    walk(run, 10_000);
    expect([run.time, run.done, run.way]).toEqual([start, true, "close"]);
  });

  it("is over at once, with all its gold, when turned round during the gilding", () => {
    const run = createRun(score, "open", { gilded: false });
    run.step(400);
    run.turn("close");
    expect([run.time, run.done]).toEqual([start, true]);
  });

  it("opens again from where a closing was turned round", () => {
    const run = createRun(score, "close", { gilded: true });
    run.step(500);
    const half = run.time;
    run.turn("open");
    expect(run.time).toBe(half);
    run.step(100);
    expect(run.time).toBe(half + 100);
    run.finish();
    expect(run.time).toBe(score.total);
  });

  it("jumps to the closed book when a closing is cut short", () => {
    const run = createRun(score, "close", { gilded: true });
    run.step(200);
    run.finish();
    expect([run.time, run.done]).toEqual([start, true]);
  });
});
