"use client";

/** A cut-out as a sticker lies on its sheet: on its paper, painted as the page paints it. */
import { useLayoutEffect, useRef, useState } from "react";
import type { Cutout, Sticker } from "@/book/types";
import { shapeOf, type Shape } from "@/page/cutouts";
import { holdPhotos, type Decoded } from "@/page/photos";
import { paintPiece } from "@/page/sticker";

/** Room round the paper for its shadow, and the corner the seal takes, in screen pixels. */
const ROOM = 7;
const SEAL = 26;

/** The most pixels to one of the shape's measure at which it lies in its tile, clear of the seal. */
function fitIn(shape: Shape, width: number, height: number) {
  const [wide, high] = reachOf(shape);
  const whole = Math.min((width / 2 - ROOM) / wide, (height / 2 - ROOM) / high);
  // The seal stands at the upper right: a point there is kept left of it, or under it.
  const clear = shape.die.reduce(
    (least, [x, y]) => (x > 0 && y < 0 ? Math.min(least, Math.max((width / 2 - SEAL) / x, (height / 2 - SEAL) / -y)) : least),
    whole,
  );
  return Math.max(0.01, clear);
}

/** How far the paper reaches from the middle, in the shape's measure. */
export const reachOf = (shape: Shape) =>
  shape.die.reduce(([wide, high], [x, y]) => [Math.max(wide, Math.abs(x)), Math.max(high, Math.abs(y))], [1, 1]);

/** Where the paper of a sticker lies on the screen, on its sheet or carried off it. */
export function paperOn(canvas: HTMLElement, cutout: Cutout): DOMRect {
  const box = canvas.getBoundingClientRect();
  const shape = shapeOf(cutout);
  const art = canvas.dataset.unit;
  if (!shape || !art) return box;
  const [wide, high] = reachOf(shape);
  const [width, height] = [wide * 2 * Number(art), high * 2 * Number(art)];
  return new DOMRect(box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
}

/**
 * The sticker and, under it, the outline it leaves behind when it is peeled off: both laid by
 * the same sums, so that the one lies exactly on the other.
 */
export function CutoutArt({ cutout }: { cutout: Cutout }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** The room its tile has for it: painted anew where that changes, so that it is never soft. */
  const [room, setRoom] = useState("");
  useLayoutEffect(() => {
    const tile = canvas.current!.parentElement!;
    const measure = () => setRoom(`${tile.clientWidth} ${tile.clientHeight}`);
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(tile);
    return () => watch?.disconnect();
  }, []);
  const [width, height] = room.split(" ").map(Number);
  const shape = width && height ? shapeOf(cutout) : null;
  const k = shape ? fitIn(shape, width, height) : 1;
  useLayoutEffect(() => {
    let gone = false;
    const element = canvas.current!;
    if (!shape) return;
    const dpr = window.devicePixelRatio || 1;
    element.width = Math.round(width * dpr);
    element.height = Math.round(height * dpr);
    const item: Sticker = { id: cutout.id, kind: "sticker", cutout: cutout.id, x: 0, y: 0, tilt: 0, width: shape.box.width * k, height: shape.box.height * k };
    const context = element.getContext("2d");
    const paint = (photo: Decoded | null) => {
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, (width * dpr) / 2, (height * dpr) / 2);
      context.clearRect(-width, -height, width * 2, height * 2);
      // A sheet's sticker is small: a lighter shadow suits it.
      paintPiece(context, shape, photo, { x: k, y: k }, dpr * 0.6);
    };
    // Its paper lies there at once, and its picture comes onto it: no tile is ever bare.
    paint(null);
    // Where the paper ends toward its upper left and its lower right, for the peel.
    const sums = shape.die.map(([x, y]) => (x + y) * k * dpr + ((width + height) * dpr) / 2);
    element.dataset.corner = `${Math.min(...sums)} ${Math.max(...sums)}`;
    element.dataset.unit = String(k);
    void holdPhotos([item], dpr).then((held) => {
      if (!gone) paint(held.of(item, dpr));
      held.release();
    });
    return () => {
      gone = true;
    };
    // A new name changes nothing of the picture.
  }, [cutout.line, cutout.photo, cutout.id, room]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <canvas ref={canvas} className="sheet-art" aria-hidden="true" />
      {shape && (
        <svg className="sheet-peeled" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <path transform={`translate(${width / 2} ${height / 2}) scale(${k})`} d={outlineOfPaper(shape)} />
        </svg>
      )}
    </>
  );
}

const outlineOfPaper = (shape: Shape) =>
  shape.die.map(([x, y], at) => `${at ? "L" : "M"}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join("") + "Z";
