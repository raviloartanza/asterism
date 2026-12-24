import { Color, DataTexture, Mesh } from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { bookLight } from "../materials";
import { Linen } from "./linen";

/** The triangles of the closed book: as the room has it, or as the hand does. */
function triangles(lit: boolean) {
  const colour = () => new Color(0.5, 0.4, 0.3);
  const model = Linen({ colour, fibres: new DataTexture(new Uint8Array(4), 1, 1), light: bookLight(colour), lit });
  const body = model.make(0.2);
  body.open(0, 0);
  let total = 0;
  body.group.traverseVisible((object) => {
    if (object instanceof Mesh) total += (object.geometry.index?.count ?? object.geometry.getAttribute("position").count) / 3;
  });
  return total;
}

describe("Linen, closed", () => {
  // Its pictures are painted on a canvas, which there is none of here: what is painted is not asked.
  beforeAll(() => {
    const nothing: unknown = new Proxy(function () {}, {
      get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : nothing),
      set: () => true,
      apply: () => nothing,
    });
    const painted = (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(4 * width * height) });
    const context = new Proxy(
      {},
      { get: (_, key) => (key === "createImageData" || key === "getImageData" ? painted : nothing), set: () => true },
    );
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => context;
      },
    );
    vi.stubGlobal("Path2D", class {});
  });

  it("is cut coarser on the shelf, where it is a few dozen pixels wide, than in the hand", () => {
    // Eight and more of them stand on the shelf.
    expect(triangles(false)).toBeLessThan(5000);
    expect(triangles(true)).toBeGreaterThan(10_000);
  });
});
