import { describe, expect, it } from "vitest";
import { framingFor, frontalPose, newPose, poseAt, project, shelfPose, SHEET } from "./framing";
import { MOVES } from "./opening";

const laptop = { width: 1440, height: 900 };
const tablet = { width: 820, height: 1180 };
const phone = { width: 390, height: 844 };

describe("framing the room", () => {
  it("lays the room wide on a laptop and tall on a phone and an upright tablet", () => {
    expect(framingFor(laptop).kind).toBe("wide");
    expect(framingFor({ width: 1180, height: 820 }).kind).toBe("wide");
    expect(framingFor(tablet).kind).toBe("tall");
    expect(framingFor(phone).kind).toBe("tall");
    expect(framingFor(phone).shelf).toBeLessThan(framingFor(tablet).shelf);
  });

  it.each([laptop, tablet, phone])("sees the whole shelf at rest at %o", (view) => {
    const framing = framingFor(view);
    const pose = shelfPose(framing, view);
    const half = framing.shelf / 200;
    for (const x of [-half, half]) {
      for (const y of [0, 2.62]) {
        const point = project(pose, view, [x, y, 0.9]);
        expect(point.x).toBeGreaterThan(0);
        expect(point.x).toBeLessThan(view.width);
        expect(point.y).toBeGreaterThan(0);
        expect(point.y).toBeLessThan(view.height);
      }
    }
  });

  it.each([laptop, tablet, phone])("puts the folded sheet on the very pixels of the first paint at %o", (view) => {
    const rect = { x: view.width * 0.2, y: 90, width: 440, height: 560 };
    const pose = frontalPose(rect, view);
    const unit = SHEET.height / 560;
    const corner = (u: number, v: number) =>
      project(pose, view, [(u - 220) * unit, SHEET.base + (515 - v) * unit, SHEET.z]);
    const scale = rect.height / 560;
    for (const [u, v] of [
      [0, 0],
      [440, 0],
      [0, 560],
      [440, 560],
    ]) {
      expect(corner(u, v).x).toBeCloseTo(rect.x + u * scale, 3);
      expect(corner(u, v).y).toBeCloseTo(rect.y + v * scale, 3);
    }
  });

  it.each([laptop, tablet, phone])("stands close to the window while it opens at %o", (view) => {
    const framing = framingFor(view);
    const frontal = frontalPose({ x: view.width * 0.2, y: 90, width: view.width * 0.6, height: view.width * 0.76 }, view);
    const pose = poseAt(MOVES.shutterRight.to - 0.02, framing, view, frontal, newPose());
    const { x, width, sill, top } = framing.window;
    const at = (u: number, v: number) => project(pose, view, [u / 100, -v / 100, 0]);
    const [head, foot] = [at(x, top), at(x, sill)];
    const [left, right] = [at(x - width / 2, sill), at(x + width / 2, sill)];
    // The hills fill the view: the opening is over half of it one way or the other.
    expect(Math.max((foot.y - head.y) / view.height, (right.x - left.x) / view.width)).toBeGreaterThan(0.6);
    // All of the opening is in sight.
    expect(head.y).toBeGreaterThan(0);
    expect(foot.y).toBeLessThan(view.height);
    expect(left.x).toBeGreaterThan(0);
    expect(right.x).toBeLessThan(view.width);
  });

  it("goes from the first paint to the shelf without a jump", () => {
    const framing = framingFor(laptop);
    const frontal = frontalPose({ x: 500, y: 90, width: 440, height: 560 }, laptop);
    const shelf = shelfPose(framing, laptop);
    const pose = newPose();
    poseAt(0, framing, laptop, frontal, pose);
    expect(pose).toEqual(frontal);
    poseAt(1, framing, laptop, frontal, pose);
    expect(pose).toEqual(shelf);
    const last = newPose();
    poseAt(0, framing, laptop, frontal, last);
    for (let i = 1; i <= 200; i++) {
      poseAt(i / 200, framing, laptop, frontal, pose);
      const moved = Math.hypot(...pose.from.map((value, axis) => value - last.from[axis]));
      // No step of a two-hundredth of the scroll covers more than a twentieth of the way it looks.
      expect(moved).toBeLessThan(Math.hypot(...pose.from.map((value, axis) => value - pose.to[axis])) / 20);
      poseAt(i / 200, framing, laptop, frontal, last);
    }
  });
});
