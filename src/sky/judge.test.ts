import { describe, expect, it } from "vitest";
import { makeJudge, type Verdict } from "./judge";

/** The time of a frame at so many a second, ms. */
const fps = (rate: number) => 1000 / rate;

/**
 * A sky with steps under it: `takes` says how long frame `n` takes at a step. What the judge asks
 * for is done, as the sky does it, for so many seconds of frames.
 */
function watched(takes: (step: number, n: number) => number, seconds = 60, { steps = 4, judge = makeJudge() } = {}) {
  const asked: string[] = [];
  const told: Verdict[] = [];
  let step = 0;
  for (let spent = 0, n = 0; spent < seconds * 1000; n++) {
    const interval = takes(step, n);
    spent += interval;
    const said = judge.frame(interval);
    if (!said) continue;
    told.push({ ...said });
    if (said.act === "lower") {
      if (step === steps) judge.stay();
      else {
        step++;
        asked.push("lower");
      }
    }
    if (said.act === "raise") {
      step--;
      asked.push("raise");
    }
  }
  return { asked, step, last: told[told.length - 1], told, judge };
}

/** A screen held back, as a battery saver holds a 164 Hz one: five or six of its frames, unevenly. */
const uneven = (_: number, n: number) => [30.5, 36.6, 33.3, 30.5, 30.5, 36.6, 36.6][(n * 3) % 7];
/** The rate the status line showed: from 28 to 33, a stretch or so of each. */
const swaying = (_: number, n: number) => fps([28, 33, 30, 29, 32][Math.floor(n / 90) % 5]);

describe("a screen the device holds back", () => {
  it.each([
    ["wavering from frame to frame", uneven],
    ["wavering from 28 to 33 fps", swaying],
    ["a steady 30", () => fps(30)],
  ])("is not a slow sky, and nothing is tried: %s", (_, takes) => {
    const { asked, last, told } = watched(takes);
    expect(asked).toEqual([]);
    expect(told.every((said) => said.held)).toBe(true);
    expect(last.taken).toBe(false);
  });

  it.each([60, 164])("is not what %i fps is, and nothing is tried there either", (rate) => {
    const { asked, last } = watched(() => fps(rate));
    expect(asked).toEqual([]);
    expect(last.held).toBe(false);
    expect(fps(last.pace)).toBeCloseTo(rate, 0);
  });

  it("may come in the middle of a visit: a drop from 164 to about 30 tries nothing", () => {
    // Wherever in a stretch of frames the drop falls.
    for (let drop = 1000; drop < 1130; drop++) {
      const { asked } = watched((step, n) => (n < drop ? fps(164) : uneven(step, n)), 30);
      expect(asked, `dropped at frame ${drop}`).toEqual([]);
    }
  });
});

describe("a slow sky", () => {
  it.each([22, 45])("tries a step at %i fps, and keeps it where it helps", (rate) => {
    const { asked, step, last } = watched((at) => (at === 0 ? fps(rate) : fps(60)));
    expect(asked).toEqual(["lower"]);
    expect(step).toBe(1);
    expect(last.taken).toBe(false);
  });

  it("keeps a step that brings it to thirty, and tries no more there", () => {
    const { asked, step } = watched((at) => (at === 0 ? fps(22) : fps(30)));
    expect(asked).toEqual(["lower"]);
    expect(step).toBe(1);
  });

  it.each([22, 45])("takes the step back at %i fps where it does not help, and tries nothing more", (rate) => {
    const { asked, step, last } = watched(() => fps(rate), 600);
    expect(asked).toEqual(["lower", "raise"]);
    expect(step).toBe(0);
    expect(last.taken).toBe(true);
  });

  it("goes on while each step helps, and stops at the first that does not", () => {
    const times = [fps(22), fps(40), fps(41), fps(90)];
    const { asked, step } = watched((at) => times[at]);
    expect(asked).toEqual(["lower", "lower", "raise"]);
    expect(step).toBe(1);
  });

  it("does not count a little faster as helping", () => {
    const { asked } = watched((at) => (at === 0 ? fps(40) : fps(43)));
    expect(asked).toEqual(["lower", "raise"]);
  });

  it("is not told by one stretch: a moment's work elsewhere tries nothing", () => {
    // Two seconds and a half of slow frames, and then as fast as before.
    let spent = 0;
    const { asked } = watched((_, n) => {
      const interval = n >= 600 && spent < 2500 ? fps(20) : fps(60);
      if (n >= 600) spent += interval;
      return interval;
    });
    expect(asked).toEqual([]);
  });

  it("does not wait for a full stretch of frames on a machine that hardly draws", () => {
    const judge = makeJudge();
    // Four frames a second: two seconds of them make a stretch, and two stretches say enough.
    const said = Array.from({ length: 16 }, () => judge.frame(250)?.act);
    expect(said.filter((act) => act !== undefined)).toEqual([null, "lower"]);
    expect(said[15]).toBe("lower");
  });

  it("is not judged by a frame or two that stand out", () => {
    const { asked, last } = watched((_, n) => (n % 40 ? fps(60) : 400));
    expect(asked).toEqual([]);
    expect(fps(last.pace)).toBeCloseTo(60, 0);
  });

  it("lets go of what it gathered when the frames are not the sky's own", () => {
    const judge = makeJudge();
    for (let n = 0; n < 40; n++) expect(judge.frame(fps(22))).toBeNull();
    judge.rest();
    for (let n = 0; n < 40; n++) expect(judge.frame(fps(22))).toBeNull();
  });

  it("tries nothing it cannot take back where no step is left", () => {
    const { asked, last } = watched(() => fps(22), 60, { steps: 0 });
    expect(asked).toEqual([]);
    expect(last.taken).toBe(false);
  });

  it("gives up a trial it can no longer compare, and may try again", () => {
    const judge = makeJudge();
    expect(judge.abandon()).toBe(false);
    watched(() => fps(22), 12, { judge: { ...judge, frame: once(judge) } });
    expect(judge.abandon()).toBe(true);
    expect(judge.abandon()).toBe(false);
    expect(watched(() => fps(60), 10, { judge }).asked).toEqual([]);
    expect(watched((at) => (at === 0 ? fps(22) : fps(60)), 20, { judge }).asked).toEqual(["lower"]);
  });
});

/** The judge's frames up to the first step it asks for, and none after: the trial is left open. */
function once(judge: ReturnType<typeof makeJudge>) {
  let asked = false;
  return (interval: number) => {
    if (asked) return null;
    const said = judge.frame(interval);
    asked = said?.act === "lower";
    return said;
  };
}
