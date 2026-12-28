// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PAGES } from "@/book/types";
import { AURA_KEY, auraScript, auraStrength, DEEP, makeAura, readFilled, rememberFilled } from "./aura";

describe("how strong the aura is", () => {
  it("is nothing for a book with no filled page", () => {
    expect(auraStrength(0)).toBe(0);
  });

  it.each([
    [1, 0.22],
    [4, 0.45],
    [12, 0.8],
    [30, 0.92],
    [60, 1],
  ])("is at %i filled pages %f (DESIGN.md)", (pages, strength) => {
    expect(auraStrength(pages)).toBeCloseTo(strength, 6);
  });

  it("grows with each page, never by a step that could be named", () => {
    let before = auraStrength(1);
    let gained = Infinity;
    for (let pages = 2; pages <= MAX_PAGES; pages++) {
      const now = auraStrength(pages);
      expect(now).toBeGreaterThan(before);
      // What a page adds changes by a hair from one to the next.
      expect(now - before).toBeLessThanOrEqual(gained + 0.0001);
      expect(now - before).toBeLessThan(0.1);
      gained = now - before;
      before = now;
    }
  });

  it("is no more than a full book's for more", () => {
    expect(auraStrength(1000)).toBe(1);
  });
});

describe("the count beside the book", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("is kept under the key it always had, so that a visitor keeps the strength they had", () => {
    expect(AURA_KEY).toBe("asterism.stars");
    expect(readFilled()).toBeNull();
    rememberFilled(14);
    expect(localStorage.getItem("asterism.stars")).toBe("14");
    expect(readFilled()).toBe(14);
    rememberFilled(0);
    expect(readFilled()).toBe(0);
  });

  it.each(["-1", "61", "1.5", "lots", ""])("is not taken on trust (%s)", (stored) => {
    localStorage.setItem(AURA_KEY, stored);
    expect(readFilled()).toBeNull();
  });

  it("is nothing where the browser refuses storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("refused");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("refused");
    });
    expect(() => rememberFilled(2)).not.toThrow();
    expect(readFilled()).toBeNull();
  });
});

describe("the script of the first paint", () => {
  const said = () => document.documentElement.style.getPropertyValue("--aura");
  const run = () => new Function(auraScript())();

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("style");
    vi.restoreAllMocks();
  });

  it("says how strong the aura of the last visit was, for the styles", () => {
    localStorage.setItem(AURA_KEY, "12");
    run();
    expect(Number(said())).toBeCloseTo(0.8, 3);
  });

  it.each([null, "0", "61", "lots"])("says nothing where there is none to say (%s)", (stored) => {
    if (stored !== null) localStorage.setItem(AURA_KEY, stored);
    run();
    expect(said()).toBe("");
  });

  it("does not fail where the browser refuses storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("refused");
    });
    expect(run).not.toThrow();
    expect(said()).toBe("");
  });
});

describe("the aura on its way to another strength", () => {
  const run = (aura: ReturnType<typeof makeAura>, ms: number) => {
    for (let at = 0; at < ms; at += 16) aura.step(Math.min(16, ms - at));
  };

  it("is there at once where no time is given", () => {
    const aura = makeAura();
    aura.to(0.8, 0);
    expect(aura.now).toEqual({ strength: 0.8, breath: -1, lift: 0 });
    expect(aura.moving()).toBe(false);
  });

  it("wells to its new strength, never all at once", () => {
    const aura = makeAura();
    aura.to(0.8, 900);
    expect(aura.now.strength).toBe(0);
    expect(aura.moving()).toBe(true);
    run(aura, 450);
    expect(aura.now.strength).toBeGreaterThan(0.2);
    expect(aura.now.strength).toBeLessThan(0.6);
    run(aura, 450);
    expect(aura.now.strength).toBeCloseTo(0.8);
    expect(aura.moving()).toBe(false);
  });

  it("goes on from where it stands when told anew, with no jump", () => {
    const aura = makeAura();
    aura.to(1, 900);
    run(aura, 450);
    const at = aura.now.strength;
    aura.to(0, 900);
    expect(aura.now.strength).toBe(at);
    run(aura, 16);
    expect(Math.abs(aura.now.strength - at)).toBeLessThan(0.02);
  });

  it("is not set back by being told the same again", () => {
    const aura = makeAura();
    aura.to(0.8, 900);
    run(aura, 450);
    const at = aura.now.strength;
    aura.to(0.8, 900);
    run(aura, 450);
    expect(aura.now.strength).toBeCloseTo(0.8);
    expect(at).toBeGreaterThan(0);
  });

  it("draws one deep breath of 1,400 ms and settles at the new strength", () => {
    const aura = makeAura();
    aura.to(0.45, 0);
    aura.deep(0.8);
    expect(DEEP).toBe(1400);
    expect(aura.now.breath).toBe(0);
    run(aura, 700);
    expect(aura.now.breath).toBeCloseTo(0.7);
    expect(aura.now.strength).toBeGreaterThan(0.45);
    expect(aura.now.strength).toBeLessThan(0.8);
    run(aura, 704);
    expect(aura.now.breath).toBe(-1);
    expect(aura.now.strength).toBeCloseTo(0.8);
    expect(aura.moving()).toBe(false);
  });

  it("lifts off and never comes back down until it is told a strength anew", () => {
    const aura = makeAura();
    aura.to(0.8, 0);
    aura.lift(0.4);
    aura.lift(0.2);
    expect(aura.now.lift).toBe(0.4);
    aura.lift(3);
    expect(aura.now.lift).toBe(1);
    // Flown off: the new book has none, and nothing of the old one is seen to fade.
    aura.to(0, 900);
    expect(aura.now).toEqual({ strength: 0, breath: -1, lift: 0 });
    // So too where the movement was cut short.
    aura.to(0.8, 0);
    aura.lift(0.3);
    aura.to(0, 900);
    expect(aura.now).toEqual({ strength: 0, breath: -1, lift: 0 });
  });
});
