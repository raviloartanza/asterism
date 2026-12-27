import { MeshBasicNodeMaterial, type Mesh } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { foldFor, newFold } from "./curl";
import { sheetMesh } from "./sheet";

const shape = { width: 1, height: 4 / 3, gutter: 0.03 };

/** The least and the greatest x of a face's points. */
const across = (face: Mesh) => {
  const at = face.geometry.getAttribute("position");
  const all = Array.from({ length: at.count }, (_, i) => at.getX(i));
  return [Math.min(...all), Math.max(...all)];
};
const close = (found: number[], wanted: number[]) => found.forEach((value, i) => expect(value).toBeCloseTo(wanted[i], 5));

describe("the sheet in the air", () => {
  it("lies on the right page before a turn and on the left one after it, both sides together", () => {
    const plain = new MeshBasicNodeMaterial();
    const leaf = sheetMesh(plain.clone(), plain.clone());
    const [front, back] = leaf.faces;
    expect(back.geometry).toBe(front.geometry);
    leaf.bend(shape, foldFor(shape, 0, { x: shape.gutter + shape.width, y: 0 }, newFold()));
    close(across(front), [shape.gutter, shape.gutter + shape.width]);
    leaf.bend(shape, foldFor(shape, 0, { x: -(shape.gutter + shape.width), y: 0 }, newFold()));
    close(across(front), [-(shape.gutter + shape.width), -shape.gutter]);
  });
});
