import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { PAGE_WIDTH } from "@/book/types";
import { aim, closedFraming, framing } from "./framing";
import { BOOK } from "./view";

const { width, height, frame } = CLOSED_BOOK;

/** A point of the scene as shares of the picture, from its left and from its top. */
function seen(camera: PerspectiveCamera, x: number, y: number, z = 0) {
  const at = new Vector3(x, y, z).project(camera);
  return [(at.x + 1) / 2, (1 - at.y) / 2];
}

/** Where a point of the cover, in page units, lies in the picture as the styles place it. */
const drawn = (x: number, y: number) => [
  (x + frame.left) / (width + frame.left + frame.right),
  (y + frame.top) / (height + frame.top + frame.bottom),
];

describe("the camera of the closed book", () => {
  const camera = new PerspectiveCamera();
  aim(camera, closedFraming(framing()));
  camera.updateMatrixWorld();

  it("shows the front board where the drawing of it stands, to the unit", () => {
    for (const [x, y] of [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
      [width / 2, height / 2],
    ]) {
      const got = seen(camera, x / PAGE_WIDTH, (height / 2 - y) / PAGE_WIDTH);
      const want = drawn(x, y);
      expect(got[0]).toBeCloseTo(want[0], 6);
      expect(got[1]).toBeCloseTo(want[1], 6);
    }
  });

  it("keeps the whole book in the picture", () => {
    for (const x of [-BOOK.bands, BOOK.width + BOOK.clasp]) {
      for (const y of [-height / 2 / PAGE_WIDTH, height / 2 / PAGE_WIDTH]) {
        for (const z of [0, -BOOK.thickness]) {
          const [across, down] = seen(camera, x, y, z);
          expect(across).toBeGreaterThan(0);
          expect(across).toBeLessThan(1);
          expect(down).toBeGreaterThan(0);
          expect(down).toBeLessThan(1);
        }
      }
    }
  });

  it("stands a little to the right and below, so that the fore edge and the tail show their gilt", () => {
    // What is behind the cover shows past its right and lower edges, and not past the others.
    const corner = seen(camera, BOOK.width, -height / 2 / PAGE_WIDTH);
    const behind = seen(camera, BOOK.width, -height / 2 / PAGE_WIDTH, -BOOK.thickness);
    expect(behind[0]).toBeGreaterThan(corner[0]);
    expect(behind[1]).toBeGreaterThan(corner[1]);
  });
});
