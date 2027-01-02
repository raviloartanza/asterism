"use client";

/**
 * The cutting table (DESIGN.md, Photos and Mounts, Cutting out; Effects, Cut-out): the photo
 * is lifted off its page and held up large over the dimmed book, as its crop shows it. A line
 * is drawn round what is to be kept, in one go or several; closed, all outside it fades and
 * the piece stands there on its paper; "Use it" lets it fall where the photo was. A dialog, so
 * that the keyboard stays inside; Escape is "Cancel" and asks nothing.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Pointed } from "react";
import type { Point } from "@/book/cut-line";
import type { Photo } from "@/book/types";
import { faded, pageColour } from "@/page/colours";
import { pathsOf, shapeOf, type Shape } from "@/page/cutouts";
import { holdPhotos, type Held } from "@/page/photos";
import { paintPiece } from "@/page/sticker";
import { EDGE_SHADOW } from "@/stickers/edge";
import { Button } from "./button";
import { cutOf, drawTo, lift, shutsAt, startLine, type Line } from "./cut-stroke";
import { durationOf } from "./dock";

/** The line snaps shut within this of its start, in page units, and within these of a screen. */
const SNAP = { units: 40, least: 22, most: 56 };
/** A piece smaller than this across, in page units, is not cut. */
const LEAST = 40;
/** How far apart the points of the line are kept, in screen pixels. */
const STEP = 2.5;
/** How near the end of a waiting line a press takes it up again. */
const TAKE = { mouse: 28, finger: 44 };
/** How far the photo can be enlarged past the size that fits, and what the loupe enlarges. */
const ZOOM = 5;
const LOUPE = { size: 120, by: 2.2, above: 96 };
/** A second finger this soon after the first took no stroke: it meant to enlarge. */
const MEANT = 220;
/**
 * The density the line and the dimming are drawn at, at most: a layer's pixels are composited
 * for every frame, and neither is seen to be softer. The dimming is one flat shade, whose edge
 * along the piece lies under the piece's paper.
 */
const DENSITY = { ink: 2, dim: 1 };
const DASH = [7, 5];
const SOLID: number[] = [];

export type Seen = { x: number; y: number; width: number; tilt: number };

type Phase = "ready" | "waiting" | "closed";
/** Where the crop lies on the table: screen pixels to one of the photo, and its top left. */
type View = { k: number; x: number; y: number };

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const ease = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "ease";
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const moveTo = (element: Element | null, frames: Keyframe[], duration: string, easing = "--ease-panel-open") =>
  element?.animate?.(frames, { duration: durationOf(duration), easing: ease(easing), fill: "both" });

/** A canvas as large as its box at the screen's density, cleared, and drawn in screen pixels. */
function sheet(canvas: HTMLCanvasElement, width: number, height: number, most = Infinity) {
  const dpr = Math.min(window.devicePixelRatio || 1, most);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const context = canvas.getContext("2d")!;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, dpr };
}

export function CuttingTable({
  item,
  seen,
  onUse,
  onClose,
}: {
  /** The photo, as it lies on its page. */
  item: Photo;
  /** Where its print is seen on the screen: its middle, its width, and its tilt. */
  seen: Seen;
  /**
   * Makes the sticker along `line`, in the photo's pixels, and gives the element that now
   * stands for it on the page.
   */
  onUse: (line: Point[]) => HTMLElement | null;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLCanvasElement>(null);
  const dim = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const piece = useRef<HTMLCanvasElement>(null);
  const loupe = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [said, setSaid] = useState<"" | "small" | "end">("");
  const [held, setHeld] = useState<Held | null>(null);
  const [leaving, setLeaving] = useState(false);
  /** Whether a line has been begun, and so is there to be seen. */
  const [inked, setInked] = useState(false);
  const touch = useRef(false);

  /** All that a pointer changes many times a second is kept here, and drawn once a frame. */
  const now = useRef({
    size: { width: 0, height: 0 },
    view: { k: 1, x: 0, y: 0 } as View,
    /** The size that fits, which enlarging counts from. */
    fit: 1,
    line: null as Line | null,
    cut: null as Point[] | null,
    shape: null as Shape | null,
    /** The pointers down, by id, where each is on the table. */
    down: new Map<number, Point>(),
    drawing: null as number | null,
    /** How long the line was as this stroke began, and when: a second finger takes it back. */
    from: 0,
    since: 0,
    near: false,
    pinch: null as null | { apart: number; middle: Point; view: View },
    at: null as Point | null,
    dirty: { photo: true, ink: true },
    frame: 0,
    pulse: 0,
  });

  const crop = item.crop;
  /** Pixels of the photo to a page unit, as it lies. */
  const perUnit = crop.width / item.width;
  const toPhoto = ([x, y]: Point): Point => {
    const { view } = now.current;
    return [crop.x + (x - view.x) / view.k, crop.y + (y - view.y) / view.k];
  };
  const toTable = ([x, y]: Point): Point => {
    const { view } = now.current;
    return [view.x + (x - crop.x) * view.k, view.y + (y - crop.y) * view.k];
  };
  const radius = () => clamp(SNAP.units * perUnit * now.current.view.k, SNAP.least, SNAP.most) / now.current.view.k;
  const decoded = held?.of(item, 100) ?? null;

  const drawPhoto = () => {
    const { size, view } = now.current;
    const canvas = photo.current;
    if (!canvas || !decoded) return;
    const { context } = sheet(canvas, size.width, size.height);
    context.imageSmoothingQuality = "high";
    const { image, scale } = decoded;
    context.drawImage(image, crop.x * scale, crop.y * scale, crop.width * scale, crop.height * scale, view.x, view.y, crop.width * view.k, crop.height * view.k);
  };

  /** The line, dashed in gold over a dark edge, with where it began and where it waits. */
  const drawLine = (context: CanvasRenderingContext2D) => {
    const { line, near, view, drawing } = now.current;
    if (!line) return;
    const x = (px: number) => view.x + (px - crop.x) * view.k;
    const y = (py: number) => view.y + (py - crop.y) * view.k;
    const first = line.points[0];
    const end = drawing !== null ? line.at : line.points[line.points.length - 1];
    // Laid out once and stroked twice: nothing is made anew for a frame.
    context.beginPath();
    context.moveTo(x(first[0]), y(first[1]));
    for (const point of line.points) context.lineTo(x(point[0]), y(point[1]));
    context.lineTo(x(end[0]), y(end[1]));
    // Within reach of its start it is shown shut.
    if (near) context.closePath();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = faded(pageColour("black"), 0.7);
    context.lineWidth = 4.5;
    context.stroke();
    context.setLineDash(DASH);
    context.strokeStyle = pageColour("gold");
    context.lineWidth = 2.25;
    context.stroke();
    context.setLineDash(SOLID);
    const dot = (point: Point, size: number) => {
      context.beginPath();
      context.arc(x(point[0]), y(point[1]), size, 0, Math.PI * 2);
      context.fillStyle = pageColour("gold");
      context.fill();
      context.strokeStyle = faded(pageColour("black"), 0.75);
      context.lineWidth = 1.5;
      context.stroke();
    };
    dot(first, near ? 8 : 5);
    if (drawing === null) dot(end, 5);
  };

  const drawLoupe = () => {
    const canvas = loupe.current;
    const { at, drawing, size } = now.current;
    if (!canvas) return;
    canvas.hidden = !(touch.current && drawing !== null && at);
    if (canvas.hidden || !at) return;
    const [x, y] = at;
    const half = LOUPE.size / 2;
    // Over the finger, or under it where there is no room above.
    const top = y - LOUPE.above - half;
    canvas.style.translate = `${clamp(x - half, 4, size.width - LOUPE.size - 4)}px ${top < 4 ? y + LOUPE.above - half : top}px`;
    const { context } = sheet(canvas, LOUPE.size, LOUPE.size);
    const from = LOUPE.size / LOUPE.by;
    for (const layer of [photo.current!, ink.current!]) {
      const own = layer.width / size.width;
      context.drawImage(layer, (x - from / 2) * own, (y - from / 2) * own, from * own, from * own, 0, 0, LOUPE.size, LOUPE.size);
    }
    context.strokeStyle = faded(pageColour("black"), 0.7);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(half, half, 3, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = pageColour("ivory");
    context.lineWidth = 1.25;
    context.stroke();
  };

  /** The piece on its paper, on a canvas of its own, and the rest of the photo dimmed. */
  const drawPiece = () => {
    const { size, view, shape } = now.current;
    const canvas = piece.current;
    const shade = dim.current;
    if (!canvas || !shade || !shape || !decoded) return;
    const { box } = shape;
    const [cx, cy] = toTable([box.x + box.width / 2, box.y + box.height / 2]);
    const edge = shape.die.reduce((most, [x, y]) => [Math.max(most[0], Math.abs(x)), Math.max(most[1], Math.abs(y))], [0, 0]);
    const [wide, high] = [(edge[0] * view.k + EDGE_SHADOW) * 2, (edge[1] * view.k + EDGE_SHADOW) * 2];
    Object.assign(canvas.style, { left: `${cx - wide / 2}px`, top: `${cy - high / 2}px`, width: `${wide}px`, height: `${high}px` });
    const { context, dpr } = sheet(canvas, wide, high);
    context.translate(wide / 2, high / 2);
    paintPiece(context, shape, decoded, { x: view.k, y: view.k }, dpr * 1.4);

    const { context: over } = sheet(shade, size.width, size.height, DENSITY.dim);
    const all = new Path2D();
    all.rect(view.x, view.y, crop.width * view.k, crop.height * view.k);
    over.fillStyle = faded(pageColour("black"), 0.72);
    over.fill(all);
    // Nothing of the dimming lies under the piece's own paper.
    over.globalCompositeOperation = "destination-out";
    over.translate(cx, cy);
    over.scale(view.k, view.k);
    over.fill(pathsOf(shape).die);
  };

  const draw = () => {
    const state = now.current;
    state.frame = 0;
    const { size, dirty } = state;
    if (dirty.photo) drawPhoto();
    if (dirty.ink && ink.current) {
      const { context } = sheet(ink.current, size.width, size.height, DENSITY.ink);
      if (!state.shape) drawLine(context);
    }
    if ((dirty.photo || dirty.ink) && state.shape) drawPiece();
    state.dirty = { photo: false, ink: false };
    drawLoupe();
  };
  const latest = useRef(draw);
  useLayoutEffect(() => {
    latest.current = draw;
  });
  const ask = useCallback((what: "photo" | "ink" | "all") => {
    const state = now.current;
    if (what !== "ink") state.dirty.photo = true;
    state.dirty.ink = true;
    state.frame ||= requestAnimationFrame(() => latest.current());
  }, []);

  /** Lays the crop in the middle of the room over the plate. */
  const fit = useCallback(() => {
    const here = table.current;
    if (!here) return;
    const state = now.current;
    const { width, height } = here.getBoundingClientRect();
    state.size = { width, height };
    const margin = width < 600 ? 14 : 40;
    const room = height - (plate.current?.offsetHeight ?? 96) - margin * 2;
    state.fit = Math.min((width - margin * 2) / crop.width, room / crop.height);
    state.view = { k: state.fit, x: (width - crop.width * state.fit) / 2, y: margin + (room - crop.height * state.fit) / 2 };
    ask("all");
  }, [ask, crop.width, crop.height]);

  useLayoutEffect(() => {
    const made = dialog.current!;
    made.showModal();
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(table.current!);
    return () => {
      watch.disconnect();
      made.close();
    };
  }, [fit]);

  // The picture, whole: a line is drawn round it large.
  useEffect(() => {
    let gone = false;
    let mine: Held | null = null;
    void holdPhotos([item], 100).then((got) => {
      if (gone) return got.release();
      mine = got;
      setHeld(got);
    });
    return () => {
      gone = true;
      mine?.release();
    };
  }, [item]);

  /** From where the print lies on the page to where it is held up, and back. */
  const flight = useCallback(() => {
    const { view, size } = now.current;
    const box = table.current!.getBoundingClientRect();
    const middle = [view.x + (crop.width * view.k) / 2, view.y + (crop.height * view.k) / 2];
    return {
      origin: `${middle[0]}px ${middle[1]}px`,
      there: `translate(${seen.x - box.x - middle[0]}px, ${seen.y - box.y - middle[1]}px) rotate(${seen.tilt}deg) scale(${seen.width / (crop.width * view.k)})`,
      size,
    };
  }, [crop.width, crop.height, seen]);

  const lifted = useRef(false);
  useLayoutEffect(() => {
    if (!held || lifted.current) return;
    lifted.current = true;
    // A frame may have been drawn before the picture was there: it is drawn now.
    now.current.dirty = { photo: true, ink: true };
    latest.current();
    const { origin, there } = flight();
    photo.current!.style.transformOrigin = origin;
    if (calm()) return void moveTo(photo.current, [{ opacity: 0 }, { opacity: 1 }], "--duration-reduced");
    // Lifted off the page: 320 ms.
    photo.current!.animate?.([{ transform: there }, { transform: "none" }], { duration: 320, easing: ease("--ease-panel-open") });
  }, [held, flight]);

  const again = () => {
    const state = now.current;
    Object.assign(state, { line: null, cut: null, shape: null, near: false, drawing: null });
    for (const canvas of [dim.current, piece.current]) canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    for (const canvas of [dim.current, piece.current]) canvas?.getAnimations?.().forEach((one) => one.cancel());
    setPhase("ready");
    setInked(false);
    setSaid("");
    ask("ink");
  };

  /** Shuts the line and shows what it cuts. */
  const close = () => {
    const state = now.current;
    const cut = state.line && cutOf(state.line.points, crop, LEAST * perUnit);
    if (!cut) {
      again();
      return setSaid("small");
    }
    state.cut = cut;
    state.line = null;
    state.near = false;
    state.shape = shapeOf({ id: "", bookId: "", photo: item.photo, line: cut, name: "", kept: false, added: 0 });
    setSaid("");
    setPhase("closed");
    latest.current();
    ask("ink");
    moveTo(dim.current, [{ opacity: 0 }, { opacity: 1 }], calm() ? "--duration-reduced" : "--duration-panel-open");
    if (!calm()) piece.current?.animate?.([{ scale: 1 }, { scale: 1.035, offset: 0.6 }, { scale: 1.02 }], { duration: 320, easing: ease("--ease-panel-open"), fill: "both" });
    else moveTo(piece.current, [{ opacity: 0 }, { opacity: 1 }], "--duration-reduced");
  };

  const on = (event: { clientX: number; clientY: number }, box = table.current!.getBoundingClientRect()): Point => [
    event.clientX - box.x,
    event.clientY - box.y,
  ];
  const inside = (at: Point): Point => {
    const { view } = now.current;
    return [clamp(at[0], view.x, view.x + crop.width * view.k), clamp(at[1], view.y, view.y + crop.height * view.k)];
  };

  /** Keeps an enlarged picture from being dragged off the table. */
  const settled = (view: View): View => {
    const { size } = now.current;
    const along = (value: number, long: number, room: number) =>
      long <= room ? (room - long) / 2 : clamp(value, room - long - 40, 40);
    const room = size.height - (plate.current?.offsetHeight ?? 96);
    return { k: view.k, x: along(view.x, crop.width * view.k, size.width), y: along(view.y, crop.height * view.k, room) };
  };

  /** Enlarged to `k` so that what lay at `was` now lies at `is`. */
  const zoomTo = (from: View, k: number, was: Point, is: Point) => {
    const state = now.current;
    const kept = clamp(k, state.fit, state.fit * ZOOM);
    const by = kept / from.k;
    state.view = settled({ k: kept, x: is[0] - (was[0] - from.x) * by, y: is[1] - (was[1] - from.y) * by });
    ask("all");
  };

  const two = () => {
    const [a, b] = [...now.current.down.values()];
    return { apart: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point };
  };

  const press = (event: Pointed) => {
    const state = now.current;
    if (event.button !== 0 || state.shape || !decoded) return;
    event.preventDefault();
    const at = on(event);
    touch.current = event.pointerType !== "mouse";
    event.currentTarget.setPointerCapture?.(event.pointerId);
    state.down.set(event.pointerId, at);
    if (state.down.size === 2) {
      // Two fingers enlarge. A stroke the first had only just begun was their start.
      if (state.drawing !== null && event.timeStamp - state.since < MEANT && state.line) {
        state.line.points.length = state.from;
        if (!state.from) state.line = null;
        state.at = null;
      }
      state.drawing = null;
      state.near = false;
      state.pinch = { ...two(), view: state.view };
      setPhase(state.line ? "waiting" : "ready");
      return ask("ink");
    }
    if (state.down.size > 2) return;
    let line = state.line;
    if (line) {
      const end = toTable(line.points[line.points.length - 1]);
      if (Math.hypot(at[0] - end[0], at[1] - end[1]) > TAKE[touch.current ? "finger" : "mouse"]) {
        state.pulse = event.timeStamp;
        return setSaid("end");
      }
    }
    const start = toPhoto(inside(at));
    state.from = line?.points.length ?? 0;
    if (!line) state.line = line = startLine(start);
    else line.at = line.points[line.points.length - 1];
    state.drawing = event.pointerId;
    state.since = event.timeStamp;
    state.at = at;
    setInked(true);
    setSaid("");
    ask("ink");
  };

  const move = (event: Pointed) => {
    const state = now.current;
    if (!state.down.has(event.pointerId)) return;
    const at = on(event);
    state.down.set(event.pointerId, at);
    if (state.pinch && state.down.size >= 2) {
      const { apart, middle } = two();
      return zoomTo(state.pinch.view, (state.pinch.view.k * apart) / state.pinch.apart, state.pinch.middle, middle);
    }
    if (state.drawing !== event.pointerId || !state.line) return;
    // Every place the pointer has been since the last frame, not the last one alone.
    const native = event.nativeEvent;
    const all = native.getCoalescedEvents?.() ?? [];
    const box = table.current!.getBoundingClientRect();
    for (const one of all.length ? all : [native]) drawTo(state.line, toPhoto(inside(on(one, box))), STEP / state.view.k);
    state.at = at;
    state.near = shutsAt(state.line, toPhoto(inside(at)), radius());
    ask("ink");
  };

  const release = (event: Pointed) => {
    const state = now.current;
    if (!state.down.delete(event.pointerId)) return;
    if (state.down.size < 2) state.pinch = null;
    if (state.drawing !== event.pointerId || !state.line) return;
    const at = toPhoto(inside(on(event)));
    lift(state.line, at, STEP / state.view.k);
    state.drawing = null;
    state.at = null;
    if (shutsAt(state.line, at, radius())) return close();
    // A press that drew nothing is no line.
    if (state.line.points.length < 2) {
      state.line = null;
      setPhase("ready");
    } else setPhase("waiting");
    ask("ink");
  };

  const wheel = useRef<(event: WheelEvent) => void>(() => {});
  useLayoutEffect(() => {
    wheel.current = (event) => {
      event.preventDefault();
      const state = now.current;
      if (state.shape || state.drawing !== null) return;
      const at = on(event);
      zoomTo(state.view, state.view.k * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0016)), at, at);
    };
  });
  useEffect(() => {
    const here = table.current;
    const turn = (event: WheelEvent) => wheel.current(event);
    here?.addEventListener("wheel", turn, { passive: false });
    return () => here?.removeEventListener("wheel", turn);
  }, []);
  useEffect(() => () => cancelAnimationFrame(now.current.frame), []);

  // A button that had the keyboard may be gone with the step it belonged to: the next has it.
  useLayoutEffect(() => {
    const made = dialog.current!;
    if (!made.contains(document.activeElement)) plate.current!.querySelector("button")?.focus();
  }, [phase, said]);

  /** Goes back to the page as it came, and is done. */
  const cancel = () => {
    if (leaving) return;
    setLeaving(true);
    const { there } = flight();
    for (const canvas of [dim.current, ink.current, piece.current]) moveTo(canvas, [{ opacity: 0 }], "--duration-reduced", "--ease-panel-close");
    const back = calm()
      ? moveTo(photo.current, [{ opacity: 0 }], "--duration-reduced", "--ease-panel-close")
      : moveTo(photo.current, [{ transform: "none" }, { transform: there }], "--duration-panel-close", "--ease-panel-close");
    if (!back) return onClose();
    void back.finished.then(onClose, onClose);
  };

  /** The piece falls to where the photo lay, as the rest of the photo fades. */
  const use = () => {
    const { cut } = now.current;
    const canvas = piece.current;
    if (!cut || !canvas || leaving) return;
    const from = canvas.getBoundingClientRect();
    const element = onUse(cut);
    const to = element?.querySelector("canvas")?.getBoundingClientRect();
    if (!element || !to || calm() || !canvas.animate) return onClose();
    setLeaving(true);
    element.style.visibility = "hidden";
    for (const layer of [photo.current, dim.current]) moveTo(layer, [{ opacity: 0 }], "--duration-panel-open");
    // The canvases are a shadow's room larger than what they show: their middles and their
    // pieces are what meet.
    const shape = now.current.shape!;
    const here = shape.box.width * now.current.view.k * 1.02;
    const there = seen.width * (shape.box.width / crop.width);
    const fall = canvas.animate(
      [
        { translate: "0px 0px", rotate: "0deg", scale: 1.02 },
        { translate: `${to.x + to.width / 2 - from.x - from.width / 2}px ${to.y + to.height / 2 - from.y - from.height / 2}px`, rotate: `${seen.tilt}deg`, scale: there / (here / 1.02) },
      ],
      // Lifted and landed: the fall itself takes 160 ms, after the way there.
      { duration: 320, easing: ease("--ease-panel-open"), fill: "both" },
    );
    const done = () => {
      element.style.visibility = "";
      element.animate?.([{ scale: 1 }, { scale: 0.97, offset: 0.4 }, { scale: 1 }], { duration: 160, easing: ease("--ease-feedback") });
      onClose();
    };
    void fall.finished.then(done, done);
  };

  const hint =
    said === "small"
      ? "Draw round something larger."
      : said === "end"
        ? "Go on from the end of the line."
        : phase === "closed"
          ? "This is your sticker."
          : phase === "waiting"
            ? "Go on from the end of the line, or close it."
            : "Draw round what you want to keep.";

  return (
    <dialog
      ref={dialog}
      className="cutting"
      aria-label="Cut out"
      // The book behind takes no swipe from here, and no key: not an arrow, not an undo.
      data-chrome
      data-controls
      onKeyDown={(event) => event.stopPropagation()}
      data-phase={phase}
      data-leaving={leaving || undefined}
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
    >
      <div
        ref={table}
        className="cutting-table"
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {/* A layer with nothing on it is not shown: each one is composited anew for every frame. */}
        <canvas ref={photo} className="cutting-photo cutting-layer" aria-hidden="true" />
        <canvas ref={dim} className="cutting-dim cutting-layer" aria-hidden="true" hidden={phase !== "closed"} />
        <canvas ref={ink} className="cutting-ink cutting-layer" aria-hidden="true" hidden={phase === "closed" || !inked} />
        <canvas ref={piece} className="cutting-piece" aria-hidden="true" hidden={phase !== "closed"} />
        <canvas ref={loupe} className="cutting-loupe" width={LOUPE.size} height={LOUPE.size} aria-hidden="true" hidden />
      </div>
      <div ref={plate} className="cutting-plate plate" role="group" aria-label="Cutting">
        <p role="status">{hint}</p>
        <div className="cutting-actions">
          {phase === "waiting" && (
            <Button variant="primary" className="px-4" onClick={close}>
              Close it
            </Button>
          )}
          {phase === "closed" && (
            <Button variant="primary" className="px-4" autoFocus onClick={use}>
              Use it
            </Button>
          )}
          {phase !== "ready" && (
            <Button className="px-4" onClick={again}>
              Again
            </Button>
          )}
          <Button className="px-4" onClick={cancel}>
            Cancel
          </Button>
        </div>
      </div>
    </dialog>
  );
}
