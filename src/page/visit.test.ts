// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import type { Look } from "@/book/types";
import { createVisit } from "./visit";

afterEach(() => localStorage.clear());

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

  it("keeps the ink and the typeface for the next visit, and nothing else", () => {
    createVisit().use(look);
    const next = createVisit();
    expect(next.look()).toEqual({ typeface: "lora", colour: "dusk", finish: "gold" });
    expect(next.recent()).toEqual(["lora"]);
  });

  it("reads nothing back that no book could hold", () => {
    for (const kept of ["{", "null", '{"typeface":"comic","colour":"url(x)","finish":"wax"}']) {
      localStorage.setItem("asterism.writing", kept);
      expect(createVisit().look()).toEqual({});
    }
  });
});
