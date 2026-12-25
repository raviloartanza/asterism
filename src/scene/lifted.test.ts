import { DataTexture, Texture } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { liftedLeaves, liftOf, type LeafPictures } from "./lifted";
import { exactness } from "./materials";

const picture = (name: string) => ({ name }) as unknown as HTMLCanvasElement;
const [over, back, below, underside, under] = ["over", "back", "below", "underside", "under"].map(picture);
const shape = { width: 1, height: 4 / 3, gutter: 0.008 };

function made() {
  const textures = new Map<HTMLCanvasElement, Texture>();
  const textureOf = (canvas: HTMLCanvasElement) => {
    let texture = textures.get(canvas);
    if (!texture) textures.set(canvas, (texture = new Texture(canvas)));
    return texture;
  };
  const blank = picture("blank");
  return liftedLeaves({ normals: new DataTexture(new Uint8Array(4), 1, 1), exact: exactness(), blank, textureOf });
}

/** What each face of the two leaves shows, those out of sight left out. */
const shown = (leaves: ReturnType<typeof made>) =>
  leaves.leaves.map(({ faces, samples }) =>
    // Its pages: the strips a wire goes through follow them.
    faces.slice(0, 2).flatMap((face, i) => (face.visible ? [(samples[i].value.image as { name: string }).name] : [])),
  );

const all: LeafPictures = { over, back, below, underside, under };

describe("the leaves that lift with the cover (DESIGN.md, Effects: Cover open)", () => {
  it("show the page that lies on top and the one under it, front and back, while they are up", () => {
    const leaves = made();
    leaves.take(all);
    expect(leaves.pose(0.66, shape, 0)).toBe(under);
    expect(shown(leaves)).toEqual([
      ["over", "back"],
      ["below", "underside"],
    ]);
  });

  it("are out of sight at both ends, the page itself lying where they will land", () => {
    const leaves = made();
    leaves.take(all);
    for (const t of [0, 0.2, 0.36, 0.96, 1]) {
      expect(leaves.pose(t, shape, 0)).toBe(over);
      expect(shown(leaves)).toEqual([[], []]);
    }
  });

  it("keep the under leaf flat below the upper one until it lifts too, so that no other page shows through", () => {
    const leaves = made();
    leaves.take(all);
    leaves.pose(0.39, shape, 0);
    expect(shown(leaves)[0]).toContain("over");
    expect(shown(leaves)[1]).toContain("below");
  });

  it("never lift the under leaf above the upper one, so that it cannot come through it", () => {
    for (let t = 0; t <= 1; t += 0.005) expect(liftOf(t, 1)).toBeLessThanOrEqual(0.62 * liftOf(t, 0) + 1e-9);
    expect(liftOf(0.66, 0)).toBeCloseTo(0.3, 5);
    expect(liftOf(0.66, 1)).toBeCloseTo(0.18, 5);
  });

  it("lift one leaf alone where the book has none under it", () => {
    const leaves = made();
    leaves.take({ ...all, below: null, underside: null, under: null });
    expect(leaves.pose(0.66, shape, 0)).toBeNull();
    expect(shown(leaves)).toEqual([["over", "back"], []]);
  });

  it("stay out of sight, and leave the page as it is, where no page lies to the right", () => {
    const leaves = made();
    leaves.take(null);
    expect(leaves.pose(0.66, shape, 0)).toBeUndefined();
    expect(shown(leaves)).toEqual([[], []]);
  });

  it("let go of the pictures once the book lies open", () => {
    const leaves = made();
    leaves.take(all);
    leaves.pose(0.66, shape, 0);
    leaves.take(null);
    for (const { samples } of leaves.leaves) for (const sample of samples) expect((sample.value.image as { name: string }).name).toBe("blank");
  });
});
