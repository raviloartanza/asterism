import { describe, expect, it } from "vitest";
import { READY_STYLES } from "./styles";
import { nearestFace } from "./typefaces";

describe("the ready styles (DESIGN.md, Ready Styles)", () => {
  it("are the table's eight, as it says each is set", () => {
    expect(
      READY_STYLES.map(({ name, look }) => [
        name,
        look.typeface,
        look.weight,
        look.italic,
        look.size,
        look.letterSpacing,
        look.lineSpacing,
        look.colour,
        look.finish,
      ]),
    ).toEqual([
      ["Gold title", "cinzel", 600, false, 84, 0.04, 1.1, "paper-ink", "gold"],
      ["Chapter", "im-fell-double-pica", 400, false, 72, 0, 1.1, "paper-ink", "ink"],
      ["Map note", "im-fell-english", 400, true, 34, 0.02, 1.3, "rubric", "ink"],
      ["Handwriting", "caveat", 500, false, 44, 0, 1.25, "paper-ink", "ink"],
      ["Letter", "homemade-apple", 400, false, 34, 0, 1.6, "dusk", "ink"],
      ["Typed", "special-elite", 400, false, 34, 0, 1.4, "paper-ink", "ink"],
      ["Marker", "permanent-marker", 400, false, 56, 0, 1.15, "midnight", "ink"],
      ["Plain", "instrument-sans", 500, false, 34, 0, 1.45, "paper-ink", "ink"],
    ]);
  });

  it("ask only for faces their typefaces have, and leave the place and the words alone", () => {
    for (const { look } of READY_STYLES) {
      expect(nearestFace(look.typeface, look.weight, look.italic)).toEqual({ weight: look.weight, italic: look.italic });
      expect(Object.keys(look).sort()).toEqual(
        ["colour", "finish", "italic", "letterSpacing", "lineSpacing", "size", "typeface", "underline", "weight"],
      );
    }
  });
});
