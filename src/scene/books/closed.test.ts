import { Color, DataTexture, Mesh } from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { MODELS, type Model } from "@/book/types";
import { bookLight } from "../materials";
import { BOOK_MODELS } from ".";
import { shelved } from "./shelved";

/** The book of a model, closed: as the room has it, or as the hand does. */
function closed(name: Model, lit: boolean) {
  const colour = () => new Color(0.5, 0.4, 0.3);
  const model = BOOK_MODELS[name]({ colour, fibres: new DataTexture(new Uint8Array(4), 1, 1), light: bookLight(colour), lit });
  // As deep as a book stands on a wide screen's shelf.
  const body = model.make(0.37);
  body.open(0, 0);
  return body;
}

function triangles(name: Model, lit: boolean) {
  let total = 0;
  closed(name, lit).group.traverseVisible((object) => {
    if (object instanceof Mesh) total += (object.geometry.index?.count ?? object.geometry.getAttribute("position").count) / 3;
  });
  return total;
}

describe.each(MODELS)("%s, closed", (model) => {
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
    // Twenty of them stand on a full shelf, which has 60,000 triangles for them.
    const shelf = triangles(model, false);
    expect(shelf).toBeLessThan(3000);
    // A plain book has less to be fine about than a sewn one, and is finer all the same.
    expect(triangles(model, true)).toBeGreaterThan(1.5 * shelf);
  });

  it("is drawn on the shelf in three draws: two pictures' worth and the labels", () => {
    const made = shelved(closed(model, false));
    expect(made.parts.length).toBeLessThanOrEqual(2);
    expect(made.labels.getAttribute("position").count).toBeGreaterThan(0);
  });
});
