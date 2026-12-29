import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOOM, DEEPENS, DRIFT, eyeOf, GROUND, periodOf, RINGS, runAt, turnAt } from "./whirl";

/** ln of the distance over the eye's, at the eye's rim and far out toward the window's edge. */
const BY_THE_BOOK = -0.2;
const AT_THE_EDGE = 0.75;

describe("the whirl's paces (DESIGN.md, Effects: Whirl of clouds, Whirl that runs)", () => {
  it("turns once in about 90 s next to the book and in about 4 min at the window's edge", () => {
    expect(turnAt(BY_THE_BOOK)).toBeCloseTo(90, -1);
    expect(turnAt(AT_THE_EDGE)).toBeCloseTo(240, -1);
    for (let v = -0.4; v < 1; v += 0.05) expect(turnAt(v + 0.05)).toBeGreaterThanOrEqual(turnAt(v));
  });

  it("is carried farthest by a run next to the book, 120 degrees, and 40 at the edge", () => {
    expect(runAt(BY_THE_BOOK)).toBeCloseTo(120, -1);
    expect(runAt(AT_THE_EDGE)).toBeCloseTo(40, -1);
    for (let v = -0.4; v < 1; v += 0.05) expect(runAt(v + 0.05)).toBeLessThanOrEqual(runAt(v));
  });

  it("draws a cloud from the window's edge to the eye in five to seven minutes", () => {
    const seconds = AT_THE_EDGE / DRIFT;
    expect(seconds).toBeGreaterThan(300);
    expect(seconds).toBeLessThan(420);
  });

  it("hides no ring's end: each next ring has come in before the one outside it has gone", () => {
    for (let at = 1; at < RINGS.length; at++) expect(RINGS[at].band[2]).toBeGreaterThan(RINGS[at - 1].band[0]);
    for (const ring of RINGS) expect(periodOf(ring.sheet)).toBeGreaterThan(0.5);
  });
});

describe("the eye", () => {
  it("is as large as the book has it on a wide window", () => {
    expect(eyeOf(0.612, 1440, 900)).toBeCloseTo(640 * 0.612, 5);
  });

  it("leaves a narrow window walls of cloud above and below", () => {
    const eye = eyeOf(0.484, 390, 844);
    expect(eye).toBeLessThan(260);
    expect(Math.log(844 / 2 / eye)).toBeGreaterThan(0.45);
  });
});

it("lays its blues where the styles lay them before the canvas comes, so nothing shifts", () => {
  const styles = readFileSync("src/sky/sky.css", "utf8");
  const stops = [...styles.matchAll(/var\(--sky-(sunlight|day-pale|day-blue)\) calc\(var\(--book-h\) \* ([\d.]+)\)/g)];
  expect(stops.map(([, tone, books]) => [tone, Number(books) * 1000])).toEqual([
    ["sunlight", GROUND.sunlight],
    ["day-pale", GROUND.pale],
    ["day-blue", GROUND.blue],
  ]);
});

it("deepens them toward the window's edges as the styles do", () => {
  const styles = readFileSync("src/sky/sky.css", "utf8").replace(/\s+/g, " ");
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  expect(styles).toContain(
    `ellipse farthest-side at 50% var(--book-y) in srgb, transparent ${percent(DEEPENS.from)}, ` +
      `var(--sky-day-deep) ${percent(DEEPENS.deep)}, var(--sky-day-cobalt) ${percent(DEEPENS.cobalt)}`,
  );
});

it("has the sun's bloom in the styles too, on the shader's own curve, so the canvas brings no new light", () => {
  const styles = readFileSync("src/sky/sky.css", "utf8");
  const stops = [...styles.matchAll(/var\(--sky-sunlight\) (\d+)%, transparent\)\s+calc\(var\(--book-h\) \* ([\d.]+)\)/g)].map(
    ([, share, books]) => [Number(share) / 100, Number(books) * 1000],
  );
  expect(stops.length).toBeGreaterThanOrEqual(5);
  for (const [share, units] of stops) {
    // As it stands when the canvas takes over: at its widest (day-shaders.ts).
    const t = Math.min(1, Math.max(0, (units - BLOOM.from) / (BLOOM.to + BLOOM.breath - BLOOM.from)));
    expect(share).toBeCloseTo(BLOOM.most * (1 - t * t * (3 - 2 * t)) ** 2, 1);
  }
  expect(stops.at(-1)![1]).toBeGreaterThanOrEqual(BLOOM.to - 100);
});
