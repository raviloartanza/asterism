/**
 * The flecks of leaf that lift off behind the gilding's wave (DESIGN.md, Effects: Gilding):
 * each born where the wave passes, carried up and aside, turning so that it catches the light,
 * and gone within a second. Placed by the time alone, from a seed, so that the movement can be
 * stood at any moment. Scene units (view.ts); nothing is made while they fly.
 */
import { CLOSED_BOOK } from "@/book/closed-book";
import type { Constellation, Point } from "@/book/constellation";
import { SQUARE } from "@/book/constellation";
import { gildingPath, headAt } from "@/book/gilding";
import { PAGE_WIDTH } from "@/book/types";
import { reachedAt } from "./opening";
import { seeded } from "./textures";

const { figure: place, height } = CLOSED_BOOK;
const UNIT = place.side / SQUARE;

/** A point of the figure's square where it lies on the front board, in scene units. */
export const onCover = ({ x, y }: Point, into: Point = { x: 0, y: 0 }): Point => {
  into.x = (place.x + x * UNIT) / PAGE_WIDTH;
  into.y = (height / 2 - place.y - y * UNIT) / PAGE_WIDTH;
  return into;
};

/** Where a fleck is: its place, the axis it turns about and how far, and its size, 0 to 1. */
export type FleckPose = { x: number; y: number; z: number; ax: number; ay: number; az: number; angle: number; scale: number };

export const fleckPose = (): FleckPose => ({ x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 1, angle: 0, scale: 0 });

/** Halfway between the key, high on the left, and the eye: a face turned this way flashes. */
const HALFWAY = [-0.15, 0.35, 0.92].map((part) => part / Math.hypot(0.15, 0.35, 0.92));
/** How narrow the flash is. */
const SHARP = 12;

/** How brightly a fleck stood like this flashes, 0 to 1. */
export function flashOf({ ax, ay, az, angle }: FleckPose) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const turned = 1 - cos;
  // Its face, the way it looked, turned about its axis.
  const x = ay * sin + ax * az * turned;
  const y = -ax * sin + ay * az * turned;
  const z = cos + az * az * turned;
  return Math.abs(x * HALFWAY[0] + y * HALFWAY[1] + z * HALFWAY[2]) ** SHARP;
}

/** How long one is in the air, in milliseconds: the least and the most. */
const LIFE = [480, 860];
/** The air holds it back: the higher this, the sooner it slows. */
const DRAG = 3.4;
/** And it settles, down the cover, in scene units a second a second. */
const FALL = 0.2;

export function createFlecks(figure: Constellation, count: number, gilding: number, seed = 5) {
  const random = seeded(seed);
  const between = (low: number, high: number) => low + (high - low) * random();
  const path = gildingPath(figure);
  const head: Point = { x: 0, y: 0 };
  const flecks = Array.from({ length: count }, (_, i) => {
    // Spread along the whole way, each a little off its place.
    const share = Math.min(1, Math.max(0, (i + between(0.1, 0.9)) / count));
    const from = onCover(headAt(path, share, head));
    const axis = [between(-1, 1), between(-1, 1), between(-0.4, 0.4)];
    const length = Math.hypot(...axis) || 1;
    return {
      birth: reachedAt(share, gilding) + between(0, 30),
      life: between(...(LIFE as [number, number])),
      x: from.x + between(-0.006, 0.006),
      y: from.y + between(-0.006, 0.006),
      vx: between(-0.16, 0.16),
      vy: between(-0.05, 0.2),
      vz: between(0.14, 0.46),
      ax: axis[0] / length,
      ay: axis[1] / length,
      az: axis[2] / length,
      spin: between(5, 13) * (random() < 0.5 ? -1 : 1),
      phase: between(0, Math.PI * 2),
      sway: between(0.004, 0.012),
      size: between(0.55, 1),
    };
  });

  return {
    count,
    /** Writes fleck `i` as it stands `ms` after the first star; false while it is not in the air. */
    place(i: number, ms: number, out: FleckPose) {
      const fleck = flecks[i];
      const age = ms - fleck.birth;
      if (age < 0 || age >= fleck.life) return false;
      const seconds = age / 1000;
      const carried = (1 - Math.exp(-DRAG * seconds)) / DRAG;
      const flutter = Math.sin(seconds * 9 + fleck.phase) * fleck.sway * Math.min(1, seconds * 4);
      out.x = fleck.x + fleck.vx * carried + flutter;
      out.y = fleck.y + fleck.vy * carried - 0.5 * FALL * seconds * seconds;
      out.z = 0.004 + fleck.vz * carried;
      out.ax = fleck.ax;
      out.ay = fleck.ay;
      out.az = fleck.az;
      out.angle = fleck.phase + fleck.spin * seconds;
      const share = age / fleck.life;
      const gone = Math.min(1, Math.max(0, (share - 0.62) / 0.38));
      out.scale = fleck.size * Math.min(1, 0.4 + age / 90) * (1 - gone * gone * (3 - 2 * gone));
      return true;
    },
  };
}
