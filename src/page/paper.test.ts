import { describe, expect, it } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import { LINED } from "./paper";

describe("lined paper", () => {
  it("is ruled at the pace of writing in the starting size (DESIGN.md, Typography)", () => {
    expect(LINED.pitch).toBe(TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing);
  });
});
