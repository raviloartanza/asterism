import { describe, expect, it } from "vitest";
import { auraStrength, type Aura } from "./aura";
import { drawnAt, lookAura, LOOK, seenAt } from "./aura-shader";

/** The look of the aura for so many pages, at a moment of the sky. */
function look(pages: number, change: Partial<Aura> & { time?: number; woken?: number; stretch?: number } = {}) {
  const { time = 0, woken = 1, stretch = 0, ...aura } = change;
  const into = new Float32Array(8);
  lookAura(into, { strength: auraStrength(pages), breath: -1, lift: 0, ...aura }, time, woken, stretch);
  return {
    reach: into[LOOK.reach],
    contrast: into[LOOK.floor] ? 1 / into[LOOK.floor] : 0,
    bright: into[LOOK.bright],
    crown: into[LOOK.crown],
    grains: into[LOOK.grains],
    lift: into[LOOK.lift],
    all: Array.from(into),
  };
}
/** Every moment of a slow breath. */
const BREATH = Array.from({ length: 91 }, (_, at) => at / 10);

describe("what the aura looks like", () => {
  it("is nothing at all for a book with no filled page", () => {
    expect(look(0).all).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("reaches from 8% to 45% of the book's height", () => {
    expect(look(1).reach).toBeCloseTo(0.08, 2);
    expect(look(60).reach).toBeCloseTo(0.45, 2);
    // Majestic already at twelve.
    expect(look(12).reach).toBeGreaterThan(0.33);
  });

  it("has its streamers stand against their gaps from 1.2:1 to 4:1", () => {
    expect(look(1).contrast).toBeCloseTo(1.2, 4);
    expect(look(60).contrast).toBeCloseTo(4, 4);
  });

  it("grows in brightness, reach, and contrast with every page", () => {
    for (let pages = 2; pages <= 60; pages++) {
      const [less, more] = [look(pages - 1), look(pages)];
      expect(more.reach).toBeGreaterThan(less.reach);
      expect(more.bright).toBeGreaterThan(less.bright);
      expect(more.contrast).toBeGreaterThan(less.contrast);
      expect(more.crown).toBeGreaterThanOrEqual(less.crown);
    }
  });

  it("has its crown and its grains of gold only at the top strengths", () => {
    expect(look(4)).toMatchObject({ crown: 0, grains: 0 });
    expect(look(12).crown).toBeGreaterThan(0.3);
    expect(look(60)).toMatchObject({ crown: 1, grains: 1 });
  });

  it("breathes once in about 9 s", () => {
    const at = (time: number) => look(30, { time }).bright;
    expect(at(9 / 4)).toBeGreaterThan(at(0));
    expect(at((3 * 9) / 4)).toBeLessThan(at(0));
    expect(at(9)).toBeCloseTo(at(0), 5);
  });

  it("draws its deep breath, out and back", () => {
    const at = (breath: number) => look(30, { breath });
    expect(at(0.7).reach).toBeGreaterThan(at(-1).reach * 1.08);
    expect(at(0.7).bright).toBeGreaterThan(at(-1).bright);
    expect(at(1.4).reach).toBeCloseTo(at(-1).reach, 5);
  });

  it("is never farther than half the book's height, at any breath or surge", () => {
    for (const time of BREATH) expect(look(60, { time, breath: 0.7, stretch: 1 }).reach).toBeLessThanOrEqual(0.5);
  });

  it("wells out from the book as the sky wakes", () => {
    expect(look(12, { woken: 0 })).toMatchObject({ reach: 0, bright: 0, grains: 0 });
    expect(look(12, { woken: 0.5 }).reach).toBeGreaterThan(0);
    expect(look(12, { woken: 0.5 }).reach).toBeLessThan(look(12).reach);
  });

  it("keeps its light while it tears, and gives it up as it rises away", () => {
    expect(look(60, { lift: 0.25 }).bright).toBeGreaterThan(look(60).bright * 0.95);
    expect(look(60, { lift: 0.25 }).grains).toBeGreaterThan(look(60).grains * 0.95);
  });

  it("goes as it lifts off, and is gone", () => {
    expect(look(60, { lift: 0.5 }).bright).toBeLessThan(look(60).bright);
    expect(look(60, { lift: 0.5 }).lift).toBe(0.5);
    expect(look(60, { lift: 1 })).toMatchObject({ bright: 0, grains: 0 });
  });
});

describe("the aura as the cover lifts, on the movement's clock", () => {
  it("is as it is round the closed book, and not there round the open one", () => {
    expect([drawnAt(0), seenAt(0)]).toEqual([0, 1]);
    expect([drawnAt(1), seenAt(1)]).toEqual([1, 0]);
  });

  it("is drawn into the gap before it goes, with no jump on the way there or back", () => {
    expect(drawnAt(0.3)).toBeGreaterThan(0.5);
    expect(seenAt(0.3)).toBe(1);
    for (let at = 1; at <= 100; at++) {
      expect(Math.abs(drawnAt(at / 100) - drawnAt((at - 1) / 100))).toBeLessThan(0.05);
      expect(Math.abs(seenAt(at / 100) - seenAt((at - 1) / 100))).toBeLessThan(0.05);
    }
  });
});
