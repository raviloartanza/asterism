"use client";

/** A cut-out as a sticker lies on its sheet: on its paper, painted as the page paints it. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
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
 * Tiles waiting to be painted, one at a time: those seen, one a frame; the rest when there is
 * nothing else to do, so that a scroll finds them there.
 */
const seen: (() => void)[] = [];
const rest: (() => void)[] = [];
let frame = 0;
let idle: ReturnType<typeof whenIdle> | 0 = 0;

/** Safari cannot say when it is idle, and a busy page never is: then it is done after a while. */
const canWait = () => typeof requestIdleCallback === "function";
const whenIdle = (work: () => void) => (canWait() ? requestIdleCallback(work, { timeout: 600 }) : window.setTimeout(work, 120));
const forget = () => {
  if (idle) (canWait() ? cancelIdleCallback : window.clearTimeout)(idle);
  idle = 0;
};

function next() {
  frame = 0;
  idle = 0;
  (seen.shift() ?? rest.shift())?.();
  book();
}

function book() {
  if (frame) return;
  if (seen.length) {
    forget();
    frame = requestAnimationFrame(next);
  } else if (rest.length) idle ||= whenIdle(next);
}

/** Puts `work` in its line; what it gives takes it out again. */
function inTurn(work: () => void, line: (() => void)[]) {
  line.push(work);
  book();
  return () => {
    const at = line.indexOf(work);
    if (at >= 0) line.splice(at, 1);
    if (seen.length || rest.length) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    forget();
  };
}

/** Whether the tile has come near what is seen of its sheet; once so, it stays so. */
function useNear(element: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near) return;
    const watch = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && setNear(true), { rootMargin: "120px" });
    watch.observe(element.current!.parentElement!);
    return () => watch.disconnect();
  }, [near, element]);
  return near;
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
  const near = useNear(canvas);
  // Going round its line is the dear part, and done for one tile at a time, near ones only.
  const [shape, setShape] = useState<Shape | null>(null);
  useEffect(
    () => inTurn(() => setShape(shapeOf(cutout)), near ? seen : rest),
    // A new name changes nothing of the shape.
    [near, cutout.line], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [width, height] = room.split(" ").map(Number);
  const k = shape && width && height ? fitIn(shape, width, height) : 1;
  useLayoutEffect(() => {
    let gone = false;
    const element = canvas.current!;
    if (!shape || !width || !height) return;
    // A sticker on its sheet is small: two pixels to one are as sharp as the eye takes them,
    // and a full sheet of them is painted in half the time.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
  }, [shape, cutout.photo, cutout.id, room]); // eslint-disable-line react-hooks/exhaustive-deps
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
