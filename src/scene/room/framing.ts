/**
 * Where the camera stands (DESIGN.md, Layout: Opening and shelf): first square on to the
 * folded sheet, on the very pixels of the first paint; then back, to see the room open; and
 * at last before the shelf. One unit of the world is 100 of the drawing.
 */
import { travel, type Travel } from "./opening";

export type View = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Point = [x: number, y: number, z: number];
export type Pose = { from: Point; to: Point };

export const FOV = 30;
const HALF = Math.tan((FOV * Math.PI) / 360);
const DEGREE = Math.PI / 180;

/** The folded sheet in the room: its height, where its foot stands, and how near it is. */
export const SHEET = { height: 2, base: 0, z: 1.25, drawn: { width: 440, height: 560, foot: 515 } } as const;

export type Framing = {
  kind: "wide" | "tall";
  /** The width of the shelf, in drawing units. */
  shelf: number;
  /** What the camera must see at rest, at the shelf's front. */
  box: { left: number; right: number; bottom: number; top: number };
};

const WIDE: Framing = { kind: "wide", shelf: 300, box: { left: -2.78, right: 2.78, bottom: -0.5, top: 3.02 } };
const TABLET: Framing = { kind: "tall", shelf: 260, box: { left: -1.5, right: 1.5, bottom: -0.8, top: 4.12 } };
const PHONE: Framing = { kind: "tall", shelf: 210, box: { left: -1.16, right: 1.16, bottom: -0.9, top: 4.1 } };

export const framingFor = ({ width, height }: View): Framing =>
  width / height >= 1.15 ? WIDE : width >= 768 ? TABLET : PHONE;

const SHELF_FRONT = 0.9;

/** A camera `distance` from what it looks at, raised by `pitch`. */
const lookingAt = (to: Point, distance: number, pitch: number): Pose => ({
  from: [to[0], to[1] + Math.sin(pitch) * distance, to[2] + Math.cos(pitch) * distance],
  to,
});

const fit = ({ box }: Framing, view: View) =>
  Math.max((box.top - box.bottom) / 2 / HALF, (box.right - box.left) / 2 / HALF / (view.width / view.height));

export function shelfPose(framing: Framing, view: View): Pose {
  const { box } = framing;
  const centre: Point = [(box.left + box.right) / 2, (box.top + box.bottom) / 2, SHELF_FRONT];
  return lookingAt(centre, fit(framing, view), 7 * DEGREE);
}

/**
 * Higher and farther off than at the shelf: the whole room is seen opening. On a tall screen
 * the window stands high above the floor, so the camera looks higher and flatter there, or
 * the shutters would open out of sight.
 */
function overviewPose(framing: Framing, view: View): Pose {
  const { box, kind } = framing;
  const [up, far, pitch] = kind === "tall" ? [0.56, 1.14, 14] : [0.36, 1.06, 21];
  const centre: Point = [0, box.bottom + (box.top - box.bottom) * up, 0.4];
  return lookingAt(centre, fit(framing, view) * far, pitch * DEGREE);
}

/** Square on to the sheet, so that it covers `rect` of the view exactly. */
export function frontalPose(rect: Rect, view: View): Pose {
  const { height, base, z, drawn } = SHEET;
  const perUnit = rect.height / height;
  const centre = base + ((drawn.foot - drawn.height / 2) / drawn.height) * height;
  const x = (view.width / 2 - rect.x - rect.width / 2) / perUnit;
  const y = centre + (rect.y + rect.height / 2 - view.height / 2) / perUnit;
  return { from: [x, y, z + view.height / 2 / HALF / perUnit], to: [x, y, z] };
}

export const newPose = (): Pose => ({ from: [0, 0, 1], to: [0, 0, 0] });

const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t;
const travelled: Travel = { away: 0, toShelf: 0 };
let kept: { framing: Framing; width: number; height: number; overview: Pose; shelf: Pose } | null = null;

/** The camera at `p` of the opening, written into `out`: nothing is made on the way. */
export function poseAt(p: number, framing: Framing, view: View, frontal: Pose, out: Pose): Pose {
  if (!kept || kept.framing !== framing || kept.width !== view.width || kept.height !== view.height) {
    kept = {
      framing,
      width: view.width,
      height: view.height,
      overview: overviewPose(framing, view),
      shelf: shelfPose(framing, view),
    };
  }
  const { away, toShelf } = travel(p, travelled);
  const { overview, shelf } = kept;
  for (const end of ["from", "to"] as const) {
    for (let axis = 0; axis < 3; axis++) {
      out[end][axis] = mix(mix(frontal[end][axis], overview[end][axis], away), shelf[end][axis], toShelf);
    }
  }
  return out;
}

/** Where a point of the world shows in the view, in pixels: what three.js would draw. */
export function project({ from, to }: Pose, view: View, point: Point, out = { x: 0, y: 0 }) {
  const fx = to[0] - from[0];
  const fy = to[1] - from[1];
  const fz = to[2] - from[2];
  const length = Math.hypot(fx, fy, fz);
  // Right is forward × up, and up is right × forward: the camera never rolls.
  const flat = Math.hypot(fx, fz);
  const right = [-fz / flat, 0, fx / flat];
  const up = [
    (right[1] * fz - right[2] * fy) / length,
    (right[2] * fx - right[0] * fz) / length,
    (right[0] * fy - right[1] * fx) / length,
  ];
  const dx = point[0] - from[0];
  const dy = point[1] - from[1];
  const dz = point[2] - from[2];
  const depth = (dx * fx + dy * fy + dz * fz) / length;
  const focal = view.height / 2 / HALF;
  out.x = view.width / 2 + ((dx * right[0] + dz * right[2]) * focal) / depth;
  out.y = view.height / 2 - ((dx * up[0] + dy * up[1] + dz * up[2]) * focal) / depth;
  return out;
}
