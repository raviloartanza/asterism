"use client";

/**
 * The crop, on the page (DESIGN.md, Photos and Mounts, Cropping). The frame stays where the
 * photo is and the rest of the picture shows round it, faint, while the page steps back. The
 * picture is moved under the frame and enlarged; the frame is pulled by its corners and sides.
 * The picture is painted once, and a gesture only moves it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Pointed } from "react";
import { enlarged, pulled, slid, type Measure, type Side } from "@/book/photo";
import type { Photo } from "@/book/types";
import { decodedPhoto, holdPhotos, type Decoded } from "./photos";

/** A step of the keys, in page units, and the fine one that Alt takes. */
const STEP = { coarse: 8, fine: 1 };
/** What a press of "+" and a turn of the wheel enlarge by. */
const NEARER = { key: 1.1, wheel: 0.0015 };
/** A press that goes no further than this, in CSS pixels, is not a drag. */
const STILL = 4;
/** More pixels than any photo has: the whole picture is asked for. */
const WHOLE = 1e6;

const SIDES: readonly Side[] = ["nw", "n", "ne", "east", "se", "s", "sw", "west"];
/** As long as a side of the frame has to be, in CSS pixels, to hold a handle between its corners. */
const ROOM = 150;

type Point = { x: number; y: number };

/** A movement of the page along the print's own axes. */
const along = ({ x, y }: Point, tilt: number): Point => {
  const turn = (-tilt * Math.PI) / 180;
  return { x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn) };
};

type Gesture = { start: Photo; from: Point; side: Side | null; outside: boolean; moved: boolean; apart: number };

export type CropperProps = {
  /** The photo as its crop now stands. */
  item: Photo;
  natural: Measure;
  /** The shape the frame keeps as it is pulled, width by height; null where it is free. */
  ratio: number | null;
  /** CSS pixels to a page unit. */
  scale: number;
  onChange: (item: Photo) => void;
  onDone: () => void;
  onCancel: () => void;
};

export function Cropper({ item, natural, ratio, scale, onChange, onDone, onCancel }: CropperProps) {
  const [live, setLive] = useState(item);
  const [seen, setSeen] = useState(item);
  if (seen !== item) {
    setSeen(item);
    setLive(item);
  }
  const [moving, setMoving] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const rest = useRef<HTMLCanvasElement>(null);
  const shown = useRef<HTMLCanvasElement>(null);
  const now = useRef(live);
  const points = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const told = useRef({ onChange, onDone, onCancel });
  useLayoutEffect(() => {
    now.current = live;
    told.current = { onChange, onDone, onCancel };
  });

  const take = (next: Photo) => {
    now.current = next;
    setLive(next);
  };

  const paint = (picture: Decoded | null) => {
    if (!picture) return;
    for (const canvas of [rest.current!, shown.current!]) {
      canvas.width = picture.image.width;
      canvas.height = picture.image.height;
      canvas.getContext("2d")?.drawImage(picture.image, 0, 0);
      canvas.dataset.drawn = "";
    }
  };

  // The page's print gives way to the crop at once: what is decoded already is shown in the
  // same frame, and the whole picture follows.
  useLayoutEffect(() => {
    paint(decodedPhoto(item.photo, "whole") ?? decodedPhoto(item.photo, "mid") ?? decodedPhoto(item.photo, "small"));
  }, [item.photo]);

  useEffect(() => {
    let gone = false;
    let release = () => {};
    void holdPhotos([item], WHOLE).then((held) => {
      if (gone) return held.release();
      release = held.release;
      paint(held.of(item, WHOLE));
    });
    return () => {
      gone = true;
      release();
    };
    // The picture, not the piece of it that is cropped.
  }, [item.photo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stage.current!.focus({ preventScroll: true }), []);

  /** Where a point of the window lies from the frame's middle, along the print's own axes. */
  const local = ({ x, y }: Point) => {
    const box = stage.current!.getBoundingClientRect();
    return along({ x: (x - box.x - box.width / 2) / scale, y: (y - box.y - box.height / 2) / scale }, now.current.tilt);
  };
  const between = () => {
    const [a, b] = [...points.current.values()];
    return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, apart: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const begin = (from: Point, side: Side | null): Gesture => {
    const at = local(from);
    const outside = Math.abs(at.x) > now.current.width / 2 || Math.abs(at.y) > now.current.height / 2;
    return { start: now.current, from, side, outside, moved: false, apart: 0 };
  };

  const down = (event: Pointed) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    stage.current!.focus({ preventScroll: true });
    stage.current!.setPointerCapture?.(event.pointerId);
    const at = { x: event.clientX, y: event.clientY };
    points.current.set(event.pointerId, at);
    const side = ((event.target as Element).closest<HTMLElement>("[data-side]")?.dataset.side ?? null) as Side | null;
    if (points.current.size === 1) gesture.current = begin(at, side);
    else if (points.current.size === 2) {
      const { middle, apart } = between();
      gesture.current = { ...begin(middle, null), apart, moved: true };
    }
  };

  const move = (event: Pointed) => {
    if (!points.current.has(event.pointerId)) return;
    event.stopPropagation();
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const held = gesture.current;
    if (!held) return;
    const pinch = held.apart && points.current.size > 1 ? between() : null;
    const to = pinch?.middle ?? { x: event.clientX, y: event.clientY };
    const by = { x: to.x - held.from.x, y: to.y - held.from.y };
    if (!held.moved && Math.hypot(by.x, by.y) < STILL) return;
    held.moved = true;
    setMoving(true);
    const page = { x: by.x / scale, y: by.y / scale };
    if (held.side) return take(pulled(held.start, natural, held.side, page.x, page.y, ratio));
    const own = along(page, held.start.tilt);
    const nearer = pinch ? enlarged(held.start, natural, pinch.apart / held.apart, local(held.from)) : held.start;
    take(slid(nearer, natural, own.x, own.y));
  };

  const up = (event: Pointed) => {
    if (!points.current.delete(event.pointerId)) return;
    event.stopPropagation();
    const held = gesture.current;
    // One finger left of two goes on moving the picture, and its lifting is no press.
    const [left] = points.current.values();
    if (left) return void (gesture.current = { ...begin(left, null), moved: true });
    gesture.current = null;
    setMoving(false);
    if (!held) return;
    if (held.moved) return told.current.onChange(now.current);
    if (held.outside && !held.side) told.current.onDone();
  };

  useEffect(() => {
    const element = stage.current!;
    let resting = 0;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      take(enlarged(now.current, natural, Math.exp(-event.deltaY * NEARER.wheel), local({ x: event.clientX, y: event.clientY })));
      setMoving(true);
      window.clearTimeout(resting);
      resting = window.setTimeout(() => {
        setMoving(false);
        told.current.onChange(now.current);
      }, 200);
    };
    // A press beside the photo is "Done", wherever it lands.
    const beside = (event: Event) => {
      const target = event.target as Element;
      if (points.current.size) return;
      if (!element.contains(target) && !target.closest?.("[data-crop-plate], [data-crop-scrim]")) told.current.onDone();
    };
    element.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointerdown", beside, true);
    return () => {
      window.clearTimeout(resting);
      element.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", beside, true);
    };
  }, [natural, scale]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Whether the frame has the room for this handle; the corners always stand. */
  const stands = (side: Side) =>
    side === "n" || side === "s" ? live.width * scale >= ROOM : side === "east" || side === "west" ? live.height * scale >= ROOM : true;

  /** Page units to a pixel of the photo. */
  const unit = live.width / live.crop.width;
  const picture: CSSProperties = {
    left: -live.crop.x * unit,
    top: -live.crop.y * unit,
    width: natural.width * unit,
    height: natural.height * unit,
  };
  return (
    <>
      <div
        data-chrome
        data-crop-scrim
        className="crop-scrim"
        onPointerDown={(event) => {
          event.stopPropagation();
          event.preventDefault();
          // A second finger beside the picture, while one holds it, is no press.
          if (!points.current.size) told.current.onDone();
        }}
        onClick={(event) => event.stopPropagation()}
      />
      <div
        ref={stage}
        data-chrome
        role="group"
        aria-label="Crop. Arrow keys move the picture, plus and minus enlarge it, Enter is done, Escape cancels."
        tabIndex={0}
        className="crop-stage"
        data-moving={moving || undefined}
        style={{
          left: live.x - live.width / 2,
          top: live.y - live.height / 2,
          width: live.width,
          height: live.height,
          transform: `rotate(${live.tilt}deg)`,
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          const size = event.altKey ? STEP.fine : STEP.coarse;
          const moves: Record<string, [number, number]> = {
            ArrowLeft: [-size, 0],
            ArrowRight: [size, 0],
            ArrowUp: [0, -size],
            ArrowDown: [0, size],
          };
          const nearer = event.key === "+" || event.key === "=" ? NEARER.key : event.key === "-" ? 1 / NEARER.key : null;
          let next: Photo | null = null;
          if (moves[event.key]) {
            const own = along({ x: moves[event.key][0], y: moves[event.key][1] }, now.current.tilt);
            next = slid(now.current, natural, own.x, own.y);
          } else if (nearer) next = enlarged(now.current, natural, nearer);
          else if (event.key !== "Enter" && event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === "Enter") return onDone();
          if (event.key === "Escape") return onCancel();
          take(next!);
          onChange(next!);
        }}
      >
        <canvas ref={rest} className="crop-rest" style={picture} aria-hidden="true" />
        <div className="crop-window">
          <canvas ref={shown} className="crop-shown" style={picture} aria-hidden="true" />
        </div>
        <div className="crop-frame" aria-hidden="true">
          {SIDES.filter(stands).map((side) => (
            <span key={side} className="crop-handle" data-side={side} />
          ))}
        </div>
      </div>
    </>
  );
}
