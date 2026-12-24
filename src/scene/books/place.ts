/**
 * Where a closed book is in the room's world: standing on the shelf, leaning out of it, or
 * in the visitor's hand. The room and the book's own scene place it by these alone, so that
 * the one takes it over from the other without its moving a pixel.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from "three/webgpu";
import { BOOK, SCALE, type Stand } from "../room/rows";
import type { Pose, View } from "../room/framing";
import type { BookBody } from "./model";

/** A book that leans out: a finger's width forward, its head toward the visitor. */
const LEAN_OUT = { slide: 0.035, tilt: (4.5 * Math.PI) / 180 };
/** How the book is held: its spine brought round a little, its head tipped far enough to show
 * the leaves, past the ten degrees at which the eye still looks up at its top edge. */
const HELD = { yaw: (14 * Math.PI) / 180, pitch: (22 * Math.PI) / 180 };
const FOV = 30;
const HALF = Math.tan((FOV * Math.PI) / 360);

/** A book is placed by the middle of its spine's face, and turned about it. */
export type Placement = { at: Vector3; turned: Quaternion };

export const newPlacement = (): Placement => ({ at: new Vector3(), turned: new Quaternion() });

const euler = new Euler();
const tilt = new Quaternion();
const lift = new Vector3();
const UP = new Vector3(0, 1, 0);
const spineOut = new Quaternion().setFromAxisAngle(UP, Math.PI / 2);

/** On the shelf at `stand`, leaned out by `leaned` of the whole way, 0 to 1. */
export function onShelf({ x, y, z, lean }: Stand, leaned: number, out: Placement) {
  // It leans as the row does about its foot, and out about the foot's front edge.
  tilt.setFromEuler(euler.set(LEAN_OUT.tilt * leaned, 0, lean, "ZXY"));
  lift.set(0, BOOK.height / 2, 0).applyQuaternion(tilt);
  out.at.set(x, y, z + LEAN_OUT.slide * leaned).add(lift);
  out.turned.copy(tilt).multiply(spineOut);
  return out;
}

const eye = new Vector3();
const seen = new Vector3();
const forward = new Vector3();
const right = new Vector3();
const above = new Vector3();
const axes = new Matrix4();
const facing = new Quaternion();

/**
 * In hand before the camera (DESIGN.md, Effects: Book pull): its cover to the visitor, three
 * fifths of a wide window's height, or four fifths of a narrow one's width. `wide` and
 * `tall` are its cover's measures in the world.
 */
export function inHand({ from, to }: Pose, view: View, wide: number, tall: number, out: Placement) {
  eye.set(from[0], from[1], from[2]);
  forward.set(to[0], to[1], to[2]).sub(eye).normalize();
  right.crossVectors(forward, UP).normalize();
  above.crossVectors(right, forward);
  const landscape = view.width >= 1024 && view.width > view.height;
  const aspect = view.width / view.height;
  const distance = landscape ? tall / (0.6 * 2 * HALF) : wide / (0.8 * 2 * HALF * aspect);
  // A little above the middle: the title's field stands under it.
  seen.copy(eye).addScaledVector(forward, distance).addScaledVector(above, (landscape ? 0.05 : 0.07) * 2 * HALF * distance);
  facing.setFromRotationMatrix(axes.makeBasis(right, above, lift.copy(forward).negate()));
  out.turned.copy(facing).multiply(tilt.setFromEuler(euler.set(HELD.pitch, HELD.yaw, 0, "XYZ")));
  // The spine's middle lies half a cover's width to the left of the book's.
  out.at.set(-wide / 2, 0, 0).applyQuaternion(out.turned).add(seen);
  return out;
}

/** The matrix that takes book space to the world, for a book so placed. */
export function matrixOf({ at, turned }: Placement, body: Pick<BookBody, "spineAt" | "middle">, out: Matrix4) {
  out.compose(at, turned, lift.setScalar(SCALE));
  // Book space counts from the spine's line and the open pages; the place, from the spine's face.
  return out.multiply(axes.makeTranslation(-body.spineAt, 0, -body.middle));
}
