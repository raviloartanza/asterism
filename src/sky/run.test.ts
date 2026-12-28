import { describe, expect, it } from "vitest";
import { aFlow, aStream, gapShape, GAPS, push, ranBy, readStream, RUN_LASTS, runSpeed, runWay, tear } from "./run";

/** The speed of the whole whirl at `now`, as a share of one run's fastest, from how far it has gone. */
const speedAt = (stream: ReturnType<typeof aStream>, now: number) => {
  const fastest = Math.max(...Array.from({ length: 380 }, (_, i) => (runWay((i + 1) / 380) - runWay(i / 380)) * 380));
  return ((ranBy(stream, now + 5) - ranBy(stream, now - 5)) * 100 * RUN_LASTS) / fastest;
};

describe("one run of the whirl", () => {
  it("starts from rest, goes only forward, and is back at rest", () => {
    expect(runWay(0)).toBe(0);
    expect(runWay(1)).toBeCloseTo(1, 10);
    for (let i = 0; i < 100; i++) expect(runWay((i + 1) / 100)).toBeGreaterThanOrEqual(runWay(i / 100));
    expect(runSpeed(0)).toBe(0);
    expect(runSpeed(1)).toBe(0);
    expect(runWay(0.001)).toBeLessThan(1e-6);
  });

  it("is at its fastest after about a second, and at its own pace again after about four", () => {
    let best = 0;
    for (let i = 0; i <= 1000; i++) if (runSpeed(i / 1000) > runSpeed(best)) best = i / 1000;
    expect(best * RUN_LASTS).toBeGreaterThan(0.9);
    expect(best * RUN_LASTS).toBeLessThan(1.5);
    expect(runSpeed(best)).toBeCloseTo(1, 3);
    expect(RUN_LASTS).toBeGreaterThan(3.4);
    expect(RUN_LASTS).toBeLessThanOrEqual(4.2);
  });
});

describe("runs after clicks", () => {
  it("carry the whirl on by one run for good", () => {
    const stream = aStream();
    push(stream, 10, 20, 1000);
    expect(ranBy(stream, 1000)).toBeCloseTo(0, 6);
    expect(ranBy(stream, 1000 + RUN_LASTS * 1000)).toBeCloseTo(1, 6);
    expect(ranBy(stream, 60_000)).toBeCloseTo(1, 6);
  });

  it("add up, a further click never setting the whirl back or jumping it on", () => {
    const stream = aStream();
    push(stream, 0, 0, 0);
    let last = ranBy(stream, 0);
    for (let now = 16; now <= 8000; now += 16) {
      if (now === 1008) push(stream, 300, 0, now);
      const at = ranBy(stream, now);
      expect(at).toBeGreaterThanOrEqual(last);
      // A frame never carries it on by more than three times one run's fastest frame.
      expect(at - last).toBeLessThan(0.033);
      last = at;
    }
    expect(last).toBeGreaterThan(1.6);
  });

  it("never pass three times the speed of one, however fast the clicks come", () => {
    const stream = aStream();
    for (let click = 0; click < 30; click++) push(stream, 0, 0, click * 120);
    for (let now = 100; now < 8000; now += 40) expect(speedAt(stream, now)).toBeLessThanOrEqual(3.06);
  });

  it("go a third as far behind the open book", () => {
    const stream = aStream();
    push(stream, 0, 0, 0, 1 / 3);
    expect(ranBy(stream, 10_000)).toBeCloseTo(1 / 3, 6);
  });

  it("are read for the canvas: where from, how long since, how much, and whether anything moves", () => {
    const stream = aStream();
    const flow = aFlow();
    expect(readStream(stream, 0, flow)).toBe(false);
    push(stream, 120, 340, 1000);
    expect(readStream(stream, 1500, flow)).toBe(true);
    expect([...flow.runs.slice(0, 4)]).toEqual([120, 340, 0.5, 1]);
    // Over once the farthest place is at rest too, half a second after the nearest.
    expect(readStream(stream, 1000 + RUN_LASTS * 1000 + 100, flow)).toBe(true);
    expect(readStream(stream, 1000 + (RUN_LASTS + 4) * 1000, flow)).toBe(false);
    expect(flow.done).toBeCloseTo(1, 5);
    expect(flow.runs[3]).toBe(0);
  });
});

describe("a gap", () => {
  it("opens in half a second and has closed after four to five", () => {
    expect(gapShape(0, 4.5)).toBe(0);
    expect(gapShape(0.5, 4.5)).toBeCloseTo(1, 6);
    expect(gapShape(2, 4.5)).toBeCloseTo(1, 6);
    expect(gapShape(4.5, 4.5)).toBeCloseTo(0, 6);
    const stream = aStream();
    const flow = aFlow();
    for (let click = 0; click < 12; click++) {
      const at = click * 10_000;
      tear(stream, 5, 5, at);
      readStream(stream, at + 3900, flow);
      expect(openOnes(flow)).toBe(1);
      readStream(stream, at + 5050, flow);
      expect(openOnes(flow)).toBe(0);
    }
  });

  it("is about 240 px long, or as long as it is told", () => {
    const stream = aStream();
    const flow = aFlow();
    tear(stream, 1, 2, 0);
    tear(stream, 3, 4, 0, 180);
    readStream(stream, 500, flow);
    expect([...flow.gaps.slice(0, 2), flow.gaps[3]]).toEqual([1, 2, 240]);
    expect(flow.gaps[7]).toBe(180);
  });

  it("is one of at most three: a fourth sends the oldest away, over a moment", () => {
    const stream = aStream();
    const flow = aFlow();
    for (let click = 0; click < 3; click++) tear(stream, click, 0, click * 600);
    readStream(stream, 1800, flow);
    tear(stream, 3, 0, 1800);
    readStream(stream, 1850, flow);
    // Not at once: the oldest is still there beside the new one, on its way out.
    expect(openOnes(flow)).toBe(4);
    expect(flow.gaps[2]).toBeGreaterThan(0.5);
    expect(flow.gaps[2]).toBeLessThan(1);
    readStream(stream, 2300, flow);
    expect(flow.gaps[2]).toBe(0);
    expect(openOnes(flow)).toBe(3);
    expect(flow.gaps.length).toBe(GAPS * 4);
  });

  it("knows how long it has been and how far the runs have carried the whirl since it was torn", () => {
    const stream = aStream();
    const flow = aFlow();
    push(stream, 0, 0, 0);
    tear(stream, 0, 0, 1000);
    readStream(stream, 3000, flow);
    expect(flow.rode[0]).toBeCloseTo(2, 6);
    expect(flow.rode[1]).toBeCloseTo(runWay(3 / RUN_LASTS) - runWay(1 / RUN_LASTS), 5);
  });
});

/** How many gaps stand open at all. */
function openOnes(flow: ReturnType<typeof aFlow>) {
  let many = 0;
  for (let at = 0; at < GAPS; at++) if (flow.gaps[at * 4 + 2] > 0) many++;
  return many;
}
