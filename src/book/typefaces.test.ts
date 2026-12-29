import { describe, expect, it } from "vitest";
import { facesOf, nearestFace, TYPEFACES } from "./typefaces";

describe("the visitor's typefaces (DESIGN.md, Typography)", () => {
  it("are 22 in five groups, each group together, in the order the list shows them", () => {
    expect(TYPEFACES).toHaveLength(22);
    const runs = TYPEFACES.map((face) => face.group).filter((group, index, all) => group !== all[index - 1]);
    expect(runs).toEqual(["handwriting", "marker", "old-print", "typewriter", "plain"]);
  });

  it("offer only the faces their family has", () => {
    expect(facesOf("kalam")).toEqual({ weights: [300, 400, 700], bold: true, italic: false });
    expect(facesOf("im-fell-english")).toEqual({ weights: [400], bold: false, italic: true });
    expect(facesOf("rock-salt")).toEqual({ weights: [400], bold: false, italic: false });
    expect(facesOf("caveat")).toMatchObject({ bold: true, italic: false });
  });

  // Nothing is slanted or thickened by the browser.
  it("give a box the face that is there nearest to the one it asks for", () => {
    expect(nearestFace("caveat", 700, true)).toEqual({ weight: 700, italic: false });
    expect(nearestFace("rock-salt", 700, false)).toEqual({ weight: 400, italic: false });
    expect(nearestFace("kalam", 500, false)).toEqual({ weight: 400, italic: false });
    expect(nearestFace("courier-prime", 600, true)).toEqual({ weight: 700, italic: true });
  });
});
