/**
 * Where an eye that looks straight along -z stands, and what of a plane it sees. The closed
 * book's camera and the open one's are both such eyes (view.ts, open.ts), so that the one can
 * go over to the other while the book opens, the picture moving from the one window to the
 * other and nothing ever jumping. Scene units; no allocation after `framing()`.
 */
import type { PerspectiveCamera } from "three/webgpu";
import type { Layout } from "@/book/open-book";
import { closedWindow } from "./view";

export type Framing = {
  /** The eye. */
  x: number;
  y: number;
  z: number;
  /** What it sees of the plane at `plane`, from edge to edge of the canvas. */
  left: number;
  right: number;
  bottom: number;
  top: number;
  plane: number;
};

const KEYS = ["x", "y", "z", "left", "right", "bottom", "top", "plane"] as const;

export const framing = (): Framing => ({ x: 0, y: 0, z: 1, left: -1, right: 1, bottom: -1, top: 1, plane: 0 });

/** The lens of the open book, looking down on the page (open.ts). */
export const OPEN_LENS = 22;

/** Points the camera so that its canvas shows exactly this window. */
export function aim(camera: PerspectiveCamera, at: Framing) {
  const distance = at.z - at.plane;
  // The narrowest window about the eye's own axis that holds what is asked for: it is a part of it.
  const across = Math.max(at.x - at.left, at.right - at.x);
  const up = Math.max(at.top - at.y, at.y - at.bottom);
  camera.position.set(at.x, at.y, at.z);
  camera.rotation.set(0, 0, 0);
  camera.fov = (2 * Math.atan(up / distance) * 180) / Math.PI;
  camera.aspect = across / up;
  camera.near = distance / 2;
  camera.far = distance + 2;
  camera.setViewOffset(2 * across, 2 * up, at.left - (at.x - across), at.y + up - at.top, at.right - at.left, at.top - at.bottom);
}

/** The closed book's frame, as its own canvas has it. */
export function closedFraming(out: Framing): Framing {
  return Object.assign(out, closedWindow(), { plane: 0 });
}

type Box = { x: number; y: number; width: number; height: number };

/**
 * The same eye and the same picture, on a canvas over the whole window, in which `frame` is
 * where the smaller canvas stood: nothing of what was seen moves by a hair.
 */
export function spread(from: Framing, frame: Box, viewport: { width: number; height: number }, out: Framing): Framing {
  const across = (from.right - from.left) / frame.width;
  const down = (from.top - from.bottom) / frame.height;
  const left = from.left - frame.x * across;
  const top = from.top + frame.y * down;
  return Object.assign(out, from, { left, right: left + viewport.width * across, top, bottom: top - viewport.height * down });
}

/** The open book's camera, which places the pages on the very pixels of the flat ones. */
export function openFraming(layout: Layout, out: Framing): Framing {
  const { dpr } = layout.viewport;
  const across = Math.round(layout.viewport.width * dpr);
  const up = Math.round(layout.viewport.height * dpr);
  const unit = layout.page.width;
  // The spine stands on the line between the pages, the pages' middle of height on the book's.
  const x = (across / 2 - layout.spine * dpr) / unit;
  const y = ((layout.right.y + layout.right.height / 2) * dpr - up / 2) / unit;
  const wide = across / unit / 2;
  const tall = up / unit / 2;
  return Object.assign(out, {
    x,
    y,
    z: tall / Math.tan((OPEN_LENS * Math.PI) / 360),
    left: x - wide,
    right: x + wide,
    bottom: y - tall,
    top: y + tall,
    plane: 0,
  });
}

/** `by` times as much seen, about the middle of the window: everything in it smaller. */
export function widen(of: Framing, by: number): Framing {
  const [x, y] = [(of.left + of.right) / 2, (of.bottom + of.top) / 2];
  of.left = x + (of.left - x) * by;
  of.right = x + (of.right - x) * by;
  of.bottom = y + (of.bottom - y) * by;
  of.top = y + (of.top - y) * by;
  return of;
}

/** `share` of the way from one framing to another. */
export function between(from: Framing, to: Framing, share: number, out: Framing): Framing {
  for (let i = 0; i < KEYS.length; i++) {
    const key = KEYS[i];
    // Written so that both ends come out to the last bit.
    out[key] = from[key] * (1 - share) + to[key] * share;
  }
  return out;
}
