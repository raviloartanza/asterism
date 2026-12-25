import { Layers, MeshBasicNodeMaterial, type Mesh } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { foldFor, newFold } from "./curl";
import { punchedSheet } from "./sheet";

const shape = { width: 1, height: 4 / 3, gutter: 0.03 };
const strip = 0.024;

function made(width: number) {
  const plain = new MeshBasicNodeMaterial();
  const leaf = punchedSheet([plain.clone(), plain.clone()], [plain.clone(), plain.clone()]);
  leaf.punch(width);
  return leaf;
}

/** The least and the greatest x of a face's points. */
const across = (face: Mesh) => {
  const at = face.geometry.getAttribute("position");
  const all = Array.from({ length: at.count }, (_, i) => at.getX(i));
  return [Math.min(...all), Math.max(...all)];
};
const close = (found: number[], wanted: number[]) => found.forEach((value, i) => expect(value).toBeCloseTo(wanted[i], 5));

describe("a leaf on a wire (DESIGN.md, Book Models: Ring)", () => {
  it("carries the strip beside its page, the wire's side of it, through the whole turn", () => {
    const leaf = made(strip);
    const [page, beside] = [leaf.faces[0], leaf.faces[2]];
    // Lying on the right.
    leaf.bend(shape, foldFor(shape, 0, { x: shape.gutter + shape.width, y: 0 }, newFold()));
    close(across(page), [shape.gutter, shape.gutter + shape.width]);
    close(across(beside), [shape.gutter - strip, shape.gutter]);
    // Turned over, lying on the left.
    leaf.bend(shape, foldFor(shape, 0, { x: -(shape.gutter + shape.width), y: 0 }, newFold()));
    close(across(page), [-(shape.gutter + shape.width), -shape.gutter]);
    close(across(beside), [-shape.gutter, -(shape.gutter - strip)]);
  });

  it("shows no strip on a book that is not punched, whatever is made visible", () => {
    const seen = new Layers();
    const bare = made(0);
    bare.faces.forEach((face) => (face.visible = true));
    expect(bare.faces.map((face) => face.layers.test(seen))).toEqual([true, true, false, false]);
    expect(made(strip).faces.map((face) => face.layers.test(seen))).toEqual([true, true, true, true]);
  });
});
