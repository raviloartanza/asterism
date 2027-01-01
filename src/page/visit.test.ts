import { describe, expect, it, vi } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import type { Look } from "@/book/types";
import { createVisit } from "./visit";

const look: Look = { ...TEXT_DEFAULTS, typeface: "lora", size: 72, colour: "dusk", finish: "gold", weight: 700 };

describe("what was last used (PRD FR-12; docs/ARCHITECTURE.md, Data Model)", () => {
  it("is the whole look within a visit, and the typefaces used, the latest first", () => {
    const visit = createVisit();
    expect([visit.look(), visit.recent()]).toEqual([{}, []]);
    visit.use(look);
    expect(visit.look()).toEqual(look);
    for (const typeface of ["caveat", "kalam", "lora", "nunito"] as const) visit.use({ ...look, typeface });
    expect(visit.recent()).toEqual(["nunito", "lora", "kalam"]);
  });

  it("hands on the ink and the typeface for the next visit, each time they change", () => {
    const keep = vi.fn();
    const visit = createVisit();
    visit.from(undefined, keep);
    visit.use(look);
    visit.use({ ...look, size: 40 });
    expect(keep.mock.calls).toEqual([[{ typeface: "lora", colour: "dusk", finish: "gold" }]]);
  });

  it("begins from what an earlier visit kept, told once", () => {
    const visit = createVisit();
    visit.from({ typeface: "lora", colour: "dusk", finish: "gold" }, () => {});
    visit.from({ typeface: "kalam" }, () => {});
    expect(visit.look()).toEqual({ typeface: "lora", colour: "dusk", finish: "gold" });
    expect(visit.recent()).toEqual(["lora"]);
  });

  it("reads nothing back that no book could hold", () => {
    for (const kept of [undefined, null, 3, "{", { typeface: "comic", colour: "url(x)", finish: "wax" }]) {
      const visit = createVisit();
      visit.from(kept, () => {});
      expect(visit.look()).toEqual({});
    }
  });
});

describe("the mount that was picked last (DESIGN.md, Photos and Mounts)", () => {
  it("is at first the white border, then what was picked, and is kept for the next visit", () => {
    const keep = vi.fn();
    const visit = createVisit();
    visit.from({ typeface: "lora" }, keep);
    expect(visit.mount()).toBe("border");
    visit.useMount("torn");
    expect(visit.mount()).toBe("torn");
    expect(keep).toHaveBeenLastCalledWith({ typeface: "lora", mount: "torn" });
    const next = createVisit();
    next.from(keep.mock.lastCall![0], () => {});
    expect(next.mount()).toBe("torn");
    const odd = createVisit();
    odd.from({ mount: "frame" }, () => {});
    expect(odd.mount()).toBe("border");
  });
});
