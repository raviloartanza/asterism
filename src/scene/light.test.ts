import { Color, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3, type PlaneGeometry } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { openBookLayout } from "@/book/open-book";
import { CLASP } from "./closed-model";
import { aim, closedFraming, framing, openFraming, spread, type Framing } from "./framing";
import { gapAt, glowSheets } from "./light";

// The colours come from the styles, which are no matter to where the light lies.
vi.mock("./tokens", () => ({ colourOf: () => new Color() }));
vi.stubGlobal("document", { documentElement: { dataset: { theme: "light" } } });

/** The closed book's frame as the styles size it on a laptop: by the book's share of the window. */
function frameIn({ width, height }: { width: number; height: number }) {
  const { frame } = CLOSED_BOOK;
  const unit = (height * CLOSED_BOOK.heightShare) / CLOSED_BOOK.height;
  const box = {
    width: (CLOSED_BOOK.width + frame.left + frame.right) * unit,
    height: (CLOSED_BOOK.height + frame.top + frame.bottom) * unit,
  };
  return { ...box, x: (width - box.width) / 2, y: (height - box.height) / 2 };
}

/** The corners of what a camera sees of the plane at `depth`. */
function corners(at: Framing, depth: number) {
  const camera = new PerspectiveCamera();
  aim(camera, at);
  camera.updateMatrixWorld();
  const ray = new Raycaster();
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => {
    ray.setFromCamera(new Vector2(x, y), camera);
    return ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -depth), new Vector3())!;
  });
}

describe("the light from between the pages", () => {
  it("comes out at the fore edge as the cover stirs", () => {
    expect(gapAt(0)).toBe(1);
  });

  it("lies just past the rising cover, where the page under it can be seen", () => {
    const early = gapAt(0.25);
    expect(early).toBeGreaterThan(0.6);
    expect(early).toBeLessThan(0.95);
    expect(gapAt(0.4)).toBeLessThan(early);
  });

  it("lies along the channel once the cover is past upright", () => {
    expect(gapAt(0.5)).toBeCloseTo(0);
    expect(gapAt(1)).toBe(0);
  });
});

describe("the light on the sky round the book", () => {
  it.each([
    [1440, 900],
    [1920, 1080],
    [3440, 1440],
    [1180, 1000],
    [1024, 600],
  ])("reaches past every edge of a %i by %i window, so that it shows none of its own", (width, height) => {
    const sheets = glowSheets(true);
    const sky = sheets.meshes[1];
    const size = (sky.geometry as PlaneGeometry).parameters;
    const viewport = { width, height };
    const ends = [
      spread(closedFraming(framing()), frameIn(viewport), viewport, framing()),
      openFraming(openBookLayout({ ...viewport, dpr: 1 }), framing()),
    ];
    for (const opened of [0, 0.25, 0.5, 1]) {
      sheets.set(1, null, opened);
      for (const end of ends) {
        for (const corner of corners(end, sky.position.z)) {
          expect(Math.abs(corner.x - sky.position.x)).toBeLessThan(size.width / 2);
          expect(Math.abs(corner.y - sky.position.y)).toBeLessThan(size.height / 2);
        }
      }
    }
    sheets.dispose();
  });

  // The sheet is a plane of colour: whatever hangs behind it is painted over.
  it("lies behind the whole of the book, the clasp's strap as far back as it can swing", () => {
    const sheets = glowSheets(true);
    const reach = Math.hypot(CLASP.hinge.x - CLASP.tip, CLASP.over + CLASP.thick - CLASP.hinge.z);
    expect(sheets.meshes[1].position.z).toBeLessThan(CLASP.hinge.z - reach);
    sheets.dispose();
  });
});
