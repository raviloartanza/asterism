import { Color, DataTexture, Mesh } from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { MODELS, type Model } from "@/book/types";
import { bookLight } from "../materials";
import { BOOK_MODELS } from ".";
import { shelved } from "./shelved";

/** The threads of every weave a model asked for. */
const woven = vi.hoisted(() => [] as number[]);
vi.mock("../textures", async (original) => {
  const real = await original<typeof import("../textures")>();
  return {
    ...real,
    linen: (...[colour, size, threads = 168]: Parameters<typeof real.linen>) => {
      woven.push(threads);
      return real.linen(colour, size, threads);
    },
  };
});

/** The book of a model, closed: as the room has it, or as the hand does. */
function closed(name: Model, lit: boolean, colour: (paint: string) => Color = () => new Color(0.5, 0.4, 0.3)) {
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

describe.each(MODELS)("%s, closed", (model) => {
  // Its pictures are painted on a canvas, which there is none of here: what is painted is not asked.
  it("is cut coarser on the shelf, where it is a few dozen pixels wide, than in the hand", () => {
    // Twenty of them stand on a full shelf, which has 60,000 triangles for them.
    const shelf = triangles(model, false);
    expect(shelf).toBeLessThan(3000);
    // A plain book has less to be fine about than a sewn one, and is finer all the same.
    expect(triangles(model, true)).toBeGreaterThan(1.5 * shelf);
  });

  it.each([true, false])("has every vertex somewhere (lit: %s)", (lit) => {
    let lost = 0;
    closed(model, lit).group.traverse((object) => {
      if (object instanceof Mesh) lost += object.geometry.getAttribute("position").array.filter((at: number) => !Number.isFinite(at)).length;
    });
    expect(lost).toBe(0);
  });

  it("is drawn on the shelf in three draws: two pictures' worth and the labels", () => {
    const made = shelved(closed(model, false));
    expect(made.parts.length).toBeLessThanOrEqual(2);
    expect(made.labels.getAttribute("position").count).toBeGreaterThan(0);
  });
});

describe("boards covered in marbled paper", () => {
  it("have it wrapped round their edges as it lies on their faces", () => {
    let boards = 0;
    closed("marbled", true).group.traverse((object) => {
      if (!(object instanceof Mesh) || object.geometry.type !== "ExtrudeGeometry") return;
      const { position, uv } = object.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        expect(uv.getX(i)).toBeCloseTo(position.getX(i), 5);
        expect(uv.getY(i)).toBeCloseTo(position.getY(i), 5);
      }
      boards++;
    });
    expect(boards).toBe(2);
  });
});

describe("black boards by night", () => {
  /** What the night adds to the paint of a model's vertices on the shelf, at the most. */
  const lifted = (name: Model) => {
    const moonlit = (paint: string) => (paint === "night-slate" ? new Color(0.06, 0.05, 0.1) : new Color(0.5, 0.4, 0.3));
    const lifts = shelved(closed(name, false, moonlit)).parts.flatMap(({ geometry }) => [...geometry.getAttribute("liftAt").array]);
    return Math.max(...lifts);
  };

  it("lifts Board off the niche behind it, and no other model", () => {
    expect(lifted("board")).toBeCloseTo(0.1);
    for (const model of MODELS) if (model !== "board") expect(lifted(model)).toBe(0);
  });
});

describe("Linen, the first of the sewn books", () => {
  it("stays as finely cut in the hand as it was made", () => {
    expect(triangles("linen", true)).toBeGreaterThan(10_000);
  });
});

describe("Board on the shelf", () => {
  it("keeps the weave of its cloth tape, so that the hand takes the book the shelf showed", () => {
    // In the room only the tape has a relief: the boards' own is for the hand.
    expect(shelved(closed("board", false)).parts.filter(({ normals }) => normals)).toHaveLength(1);
  });

  it("has as many threads in its tape as in the hand, so that the weave does not change as it is taken", () => {
    const asked = (lit: boolean) => {
      woven.length = 0;
      closed("board", lit);
      return [...woven];
    };
    expect(asked(false)).toEqual(asked(true));
  });

  it("keeps the tape pale by night, which is what tells this book from a shadow", () => {
    const dim = (paint: string) => new Color(0.8, 0.8, 0.8).multiplyScalar(paint.startsWith("night-") ? 0.2 : 1);
    const [tape] = shelved(closed("board", false, dim)).parts.filter(({ normals }) => normals);
    const tint = tape.geometry.getAttribute("tintAt");
    // The tape's vertices are those that wear its weave; what else is merged with it has no picture.
    const worn = Array.from({ length: tint.count }, (_, i) => i).filter((i) => tint.getW(i) === 1);
    expect(worn.length).toBeGreaterThan(0);
    expect(Math.min(...worn.map((i) => tint.getX(i)))).toBeGreaterThan(0.4);
  });
});

describe.each(MODELS)("%s's labels by night", (model) => {
  // Board's label, the darkest paper, read 4.26:1 by night at three fifths of its light.
  it("keep two thirds of their light, so that the ink still reads at 4.5:1 (DESIGN.md, Accessibility)", () => {
    const taken: Color[] = [];
    // A night that leaves a fifth of every paint, about what it leaves of cream paper.
    const dim = (paint: string) => new Color(0.8, 0.8, 0.8).multiplyScalar(paint.startsWith("night-") ? 0.2 : 1);
    closed(model, false, dim).group.traverse((object) => {
      if (object instanceof Mesh && object.userData.label) taken.push(object.material.userData.bound.tint);
    });
    expect(taken).toHaveLength(2);
    for (const tint of taken) expect(Math.min(...tint.toArray())).toBeGreaterThan(0.65);
  });
});
