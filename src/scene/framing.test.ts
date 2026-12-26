import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { openBookLayout } from "@/book/open-book";
import { aim, between, closedFraming, framing, openFraming, spread, widen } from "./framing";

/** Where a point of the scene is seen, in the pixels of a canvas of this size. */
function seen(camera: PerspectiveCamera, point: [number, number, number], width: number, height: number) {
  camera.updateMatrixWorld();
  const at = new Vector3(...point).project(camera);
  return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
}

const units = (length: number) => length / 1080;
const { frame } = CLOSED_BOOK;
/** The closed book's frame on a laptop, in CSS pixels of the window. */
const box = { x: 500, y: 110, width: 480, height: (480 * (CLOSED_BOOK.height + 190)) / (CLOSED_BOOK.width + 190) };
const viewport = { width: 1440, height: 900 };

describe("the framing of the closed book", () => {
  it("has the frame's corners in the corners of its canvas", () => {
    const camera = new PerspectiveCamera();
    aim(camera, closedFraming(framing()));
    const corners = [
      [-units(frame.left), units(CLOSED_BOOK.height) / 2 + units(frame.top), 0, 0, 0],
      [units(CLOSED_BOOK.width + frame.right), -units(CLOSED_BOOK.height) / 2 - units(frame.bottom), 0, 700, 800],
    ];
    for (const [x, y, z, px, py] of corners) {
      const at = seen(camera, [x, y, z], 700, 800);
      expect(at.x).toBeCloseTo(px, 6);
      expect(at.y).toBeCloseTo(py, 6);
    }
  });

  it("spread over the window, shows every point where the smaller canvas had it", () => {
    const own = new PerspectiveCamera();
    const wide = new PerspectiveCamera();
    const closed = closedFraming(framing());
    aim(own, closed);
    aim(wide, spread(closed, box, viewport, framing()));
    // Points out of the face's plane too: the eye stands where it stood.
    for (const point of [
      [0.2, 0.3, 0],
      [1.05, -0.7, -0.19],
      [0, 0.7, -0.09],
      [0.6, 0, 0.3],
    ] as const) {
      const small = seen(own, [...point], box.width, box.height);
      const all = seen(wide, [...point], viewport.width, viewport.height);
      expect(all.x).toBeCloseTo(box.x + small.x, 4);
      expect(all.y).toBeCloseTo(box.y + small.y, 4);
    }
  });
});

describe("the framing of the open book", () => {
  it.each([
    ["laptop", { width: 1440, height: 900, dpr: 1 }],
    ["phone", { width: 390, height: 844, dpr: 3 }],
    ["tablet", { width: 820, height: 1180, dpr: 2 }],
  ])("has the pages of a %s on the very pixels the flat pages cover", (_, size) => {
    const layout = openBookLayout(size);
    const camera = new PerspectiveCamera();
    aim(camera, openFraming(layout, framing()));
    const gutter = layout.gutter / (layout.page.width / size.dpr);
    const corner = seen(camera, [gutter, units(1440) / 2, 0], size.width, size.height);
    expect(corner.x).toBeCloseTo(layout.right.x, 3);
    expect(corner.y).toBeCloseTo(layout.right.y, 3);
    const foot = seen(camera, [gutter + 1, -units(1440) / 2, 0], size.width, size.height);
    expect(foot.x).toBeCloseTo(layout.right.x + layout.right.width, 3);
    expect(foot.y).toBeCloseTo(layout.right.y + layout.right.height, 3);
  });

  it("looks straight down with the lens the page turn has", () => {
    const camera = new PerspectiveCamera();
    aim(camera, openFraming(openBookLayout({ width: 1440, height: 900, dpr: 1 }), framing()));
    expect(camera.fov).toBeCloseTo(22, 6);
    expect(camera.view?.offsetX).toBeCloseTo(0, 6);
    expect(camera.view?.offsetY).toBeCloseTo(0, 6);
  });
});

describe("between two framings", () => {
  const closed = closedFraming(framing());
  const open = openFraming(openBookLayout({ width: 1440, height: 900, dpr: 1 }), framing());

  it("is the first at the start and the second at the end", () => {
    expect(between(closed, open, 0, framing())).toEqual(closed);
    expect(between(closed, open, 1, framing())).toEqual(open);
  });

  it("goes evenly from one to the other", () => {
    const half = between(closed, open, 0.5, framing());
    expect(half.x).toBeCloseTo((closed.x + open.x) / 2, 9);
    expect(half.left).toBeCloseTo((closed.left + open.left) / 2, 9);
    expect(half.plane).toBeCloseTo((closed.plane + open.plane) / 2, 9);
  });
});

describe("stepping back from the window", () => {
  const window_ = () => Object.assign(framing(), { left: -1, right: 3, bottom: -2, top: 0, z: 5 });

  it("sees more about the same middle, from the same eye", () => {
    const wider = widen(window_(), 1.5);
    expect([wider.left, wider.right, wider.bottom, wider.top]).toEqual([-2, 4, -2.5, 0.5]);
    expect(wider.z).toBe(5);
  });

  it("changes nothing by one", () => {
    expect(widen(window_(), 1)).toEqual(window_());
  });
});
