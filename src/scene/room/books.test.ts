import {
  Color,
  DataTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  Scene,
  Vector3,
} from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { bookLight } from "../materials";
import { shelfBooks, type ShelfBook } from "./books";
import { drawRoom } from "./drawing";
import { framingFor } from "./framing";
import { MODEL_PLACES } from "./rows";

/** A picture as the page sends one. */
const bitmap = () => ({ width: 100, height: 100, close: vi.fn() }) as unknown as ImageBitmap;

const book = (row: 0 | 1, place: number): ShelfBook => ({
  key: `${row}-${place}`,
  model: "linen",
  row,
  place,
  title: "Linen",
  spine: bitmap(),
  cover: bitmap(),
});

/** Eight models above, and `below` of the visitor's books. */
const books = (below: number) => [
  ...Array.from({ length: MODEL_PLACES }, (_, place) => book(0, place)),
  ...Array.from({ length: below }, (_, place) => book(1, place)),
];

function shelf(width = 1440, height = 900) {
  const framing = framingFor({ width, height });
  const room = drawRoom(framing);
  const scene = new Scene();
  const shade = new MeshBasicNodeMaterial();
  const boards = [new Object3D(), new Object3D()].map((object) => {
    scene.add(object);
    return { object, at: new Vector3() };
  }) as [{ object: Object3D; at: Vector3 }, { object: Object3D; at: Vector3 }];
  const colour = () => new Color(0.5, 0.4, 0.3);
  const made = shelfBooks({
    into: scene,
    room,
    boards,
    colour,
    fibres: new DataTexture(new Uint8Array(4), 1, 1),
    light: bookLight(colour),
    shade,
  });

  /** What the renderer would be asked to draw. */
  const drawn = () => {
    let draws = 0;
    let triangles = 0;
    scene.updateMatrixWorld(true);
    scene.traverseVisible((object) => {
      if (!(object instanceof Mesh)) return;
      const times = object instanceof InstancedMesh ? object.count : 1;
      if (!times) return;
      draws += 1;
      triangles += (times * (object.geometry.index?.count ?? object.geometry.getAttribute("position").count)) / 3;
    });
    return { draws, triangles };
  };
  /** Where the shade of each book drawn lies: one for each, so it tells which are drawn. */
  const shades = () => {
    const at: Vector3[] = [];
    const matrix = new Matrix4();
    scene.traverseVisible((object) => {
      if (!(object instanceof InstancedMesh) || object.material !== shade) return;
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        at.push(new Vector3().setFromMatrixPosition(matrix));
      }
    });
    return at;
  };
  return { made, room, boards, drawn, shades };
}

describe("many books on the shelf", () => {
  // Their pictures are painted on a canvas, which there is none of here: what is painted is not asked.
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
        constructor(
          public width = 1,
          public height = 1,
        ) {}
      },
    );
    vi.stubGlobal("Path2D", class {});
  });

  it("asks for no more draws for twenty books than for one", () => {
    const one = shelf();
    one.made.set([book(0, 0)], null);
    const full = shelf();
    full.made.set(books(12), null);
    expect(full.drawn().draws).toBe(one.drawn().draws);
    expect(one.drawn().draws).toBeLessThanOrEqual(4);
  });

  it("draws a full shelf in 60,000 triangles at the most", () => {
    const { made, drawn } = shelf();
    made.set(books(12), null);
    expect(drawn().triangles).toBeLessThan(60_000);
  });

  it("draws only the books in view, and others as their row slides", () => {
    const { made, room, shades } = shelf(390, 844);
    made.set(books(40), null);
    const right = room.rows[1].right / 100;
    const lower = () => shades().filter((at) => at.y < -room.rows[0].floor / 100);
    expect(lower().length).toBeGreaterThan(3);
    expect(lower().length).toBeLessThan(20);
    expect(Math.max(...lower().map((at) => at.x))).toBeLessThan(right + 0.2);
    made.slide(1, 6);
    expect(lower().length).toBeGreaterThan(3);
    expect(Math.max(...lower().map((at) => at.x))).toBeLessThan(right + 0.2);
  });

  it("leaves out the book in hand, and has it again when it is put back", () => {
    const { made, shades } = shelf();
    made.set(books(10), null);
    expect(shades()).toHaveLength(18);
    made.lift("1-3");
    expect(shades()).toHaveLength(17);
    made.lift(null);
    expect(shades()).toHaveLength(18);
  });

  it("stands its books on their boards as the boards rise", () => {
    const { made, boards, shades } = shelf();
    made.set(books(0), null);
    const before = shades()[0].y;
    boards[0].object.position.y = 0.25;
    made.follow();
    expect(shades()[0].y).toBeCloseTo(before + 0.25);
    boards[0].object.visible = false;
    made.follow();
    expect(shades()).toHaveLength(0);
  });

  it("closes the pictures it is sent for a book it already has", () => {
    const { made } = shelf();
    made.set([book(0, 0)], null);
    const again = book(0, 0);
    made.set([again], null);
    expect(again.spine!.close).toHaveBeenCalled();
    expect(again.cover!.close).toHaveBeenCalled();
  });
});
