"use client";

/**
 * The hand on a page while Draw is in use (DESIGN.md, Drawing: "The hand"). It takes the
 * pointer over the page and paints the line on a canvas of its own as it grows, by the code
 * that paints it once kept (ink.ts); finished lines are not drawn again while it does, and
 * nothing here renders while the hand moves. As the hand lifts, the line goes into the book.
 */
import { useEffect, useLayoutEffect, useRef, type PointerEvent as PagePointer, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { Draw } from "@/app/use-draw";
import { intoPlane, planeOf } from "@/book/drawing";
import { strokeStart, type Start } from "@/book/draw-settings";
import { takeUp, type Hand, type Reading } from "@/book/hand";
import { PAGE_HEIGHT, PAGE_WIDTH, strideOf, TENTHS, type Drawing, type Page, type Stroke } from "@/book/types";
import { pageColour } from "./colours";
import { forgetPainted, paintLive, paintOwn, SHEETS } from "./ink";

/** A stroke a second finger comes to within this long was no stroke yet. */
const JUST_BEGUN = 500;
/** The least ring that is still seen, in CSS px. */
const LEAST_RING = 6;

type Running = {
  pointer: number;
  type: string;
  began: number;
  start: Start;
  hand: Hand;
  /** CSS px to a page unit, and where the page's corner lies in the window. */
  scale: number;
  left: number;
  top: number;
  /** How many places of the eraser's way have been rubbed, by piece. */
  rubbed: number[];
};

const WHOLE = { x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT };
/** A drawing not yet begun lies on its page as the page is. */
const blank = (id: string, strokes: Stroke[]): Drawing => ({
  kind: "drawing",
  id,
  x: PAGE_WIDTH / 2,
  y: PAGE_HEIGHT / 2,
  width: PAGE_WIDTH,
  height: PAGE_HEIGHT,
  tilt: 0,
  frame: WHOLE,
  strokes,
  description: "",
});

const drawingsOf = (page: Page) => page.items.filter((item): item is Drawing => item.kind === "drawing");

export function PenSurface({
  page,
  scale,
  density,
  draw,
  under,
  over,
}: {
  page: Page;
  /** CSS pixels to a page unit, and device pixels to one. */
  scale: number;
  density: number;
  draw: Draw;
  /** The live canvases, in the layer of the items: the marker's, and that of ink and foil. */
  under: RefObject<HTMLCanvasElement | null>;
  over: RefObject<HTMLCanvasElement | null>;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const running = useRef<Running | null>(null);
  const frame = useRef(0);
  const latest = useRef({ page, density, draw });
  useLayoutEffect(() => {
    latest.current = { page, density, draw };
  });

  const sheetOf = (id: string, sheet: string) => {
    const section = surface.current?.closest("section");
    return section?.querySelector<HTMLCanvasElement>(`:is([data-item="${id}"], [data-under="${id}"]) canvas[data-sheet="${sheet}"]`);
  };

  /** Puts back what the eraser has taken from the sheets on view but not from the book. */
  const repaint = (drawings: readonly Drawing[]) => {
    for (const drawing of drawings) {
      for (const sheet of SHEETS) {
        const canvas = sheetOf(drawing.id, sheet);
        if (canvas) paintOwn(canvas, drawing, sheet, latest.current.page.paper.tone, latest.current.density);
      }
    }
  };

  const clear = () => {
    for (const canvas of [under.current, over.current]) {
      const context = canvas?.getContext("2d");
      if (!canvas || !context) continue;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  /** Rubs the eraser's new way off the drawings' own sheets, as the book will have it. */
  const rub = ({ hand, start, rubbed }: Running) => {
    for (const drawing of drawingsOf(latest.current.page)) {
      const plane = planeOf(drawing);
      for (const sheet of SHEETS) {
        const canvas = sheetOf(drawing.id, sheet);
        const context = canvas?.getContext("2d");
        if (!canvas || !context) continue;
        forgetPainted(canvas);
        const across = canvas.width / drawing.frame.width;
        const down = canvas.height / drawing.frame.height;
        context.save();
        context.setTransform(across, 0, 0, down, -drawing.frame.x * across, -drawing.frame.y * down);
        context.globalCompositeOperation = "destination-out";
        context.lineCap = context.lineJoin = "round";
        context.strokeStyle = pageColour("black");
        context.lineWidth = start.width / plane.scale;
        hand.pieces.forEach((points, piece) => {
          const from = Math.max(0, (rubbed[piece] ?? 0) - 2);
          context.beginPath();
          context.moveTo(...plane.toPlane(points[from] / TENTHS, points[from + 1] / TENTHS));
          // A single place is a dab.
          for (let at = from; at < points.length; at += 2) {
            const [u, v] = plane.toPlane(points[at] / TENTHS, points[at + 1] / TENTHS);
            context.lineTo(u + (at === from ? 0.01 : 0), v);
          }
          context.stroke();
        });
        context.restore();
      }
    }
    hand.pieces.forEach((points, piece) => (rubbed[piece] = points.length));
  };

  const strokesOf = ({ hand, start }: Running): Stroke[] =>
    hand.pieces.filter((points) => points.length >= strideOf(start.tool)).map((points) => ({ ...start, points }) as Stroke);

  const paint = () => {
    frame.current = 0;
    const now = running.current;
    if (!now) return;
    if (now.start.tool === "eraser") return rub(now);
    const { page, density, draw } = latest.current;
    const canvas = now.start.tool === "marker" ? under.current : over.current;
    if (!canvas) return;
    const into = draw.target(page.id);
    const strokes = strokesOf(now);
    const drawing = into
      ? { ...into, strokes: strokes.map((stroke) => intoPlane(stroke, into)) }
      : blank(draw.idFor(page.id), strokes);
    paintLive(canvas, drawing, now.start.tool === "marker" ? "marker" : "ink", page.paper.tone, density);
  };
  const schedule = () => {
    frame.current ||= requestAnimationFrame(paint);
  };

  /** The stroke is over: kept, or as though it never was. */
  const end = (keep: boolean, leaving = false) => {
    const now = running.current;
    if (!now) return;
    running.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const before = drawingsOf(latest.current.page);
    if (keep) {
      const commit = () => latest.current.draw.commit(latest.current.page.id, strokesOf(now));
      // The book shows the line in the same frame in which the live one goes: no blink.
      if (leaving) commit();
      else flushSync(commit);
    }
    clear();
    if (now.start.tool === "eraser") repaint(drawingsOf(latest.current.page).filter((drawing) => before.includes(drawing)));
  };

  // A surface that goes, by a turn or by "Done", keeps what was drawn on it.
  const last = useRef(end);
  useLayoutEffect(() => {
    last.current = end;
  });
  useEffect(() => () => last.current(true, true), []);

  /** The ring where the line would be: by the pointer, and as wide as it. */
  const point = (event: PagePointer, shown: boolean) => {
    const element = ring.current!;
    element.hidden = !shown || event.pointerType === "touch";
    if (element.hidden) return;
    const bounds = surface.current!.getBoundingClientRect();
    const across = Math.max(LEAST_RING, latest.current.draw.width * scale);
    element.style.width = element.style.height = `${across}px`;
    element.style.translate = `${event.clientX - bounds.left - across / 2}px ${event.clientY - bounds.top - across / 2}px`;
  };

  const readingOf = (event: PointerEvent, { left, top, scale }: Running): Reading => ({
    x: (event.clientX - left) / scale,
    y: (event.clientY - top) / scale,
    time: event.timeStamp,
    pressure: event.pressure,
    stylus: event.pointerType === "pen",
  });

  const down = (event: PagePointer) => {
    const native = event.nativeEvent;
    const { draw } = latest.current;
    // A stylus's other end says it by its button.
    const otherEnd = event.pointerType === "pen" && (event.button === 5 || Boolean(event.buttons & 32));
    if (event.button !== 0 && !otherEnd) return;
    event.preventDefault();
    if (event.pointerType === "pen") draw.stylus.current = true;
    else if (event.pointerType === "touch" && draw.stylus.current) return;
    const now = running.current;
    if (now) {
      if (event.pointerType === "touch" && now.type === "touch" && event.timeStamp - now.began < JUST_BEGUN) end(false);
      // A stylus takes the place of the hand that came down before it.
      else if (event.pointerType === "pen" && now.type === "touch") end(false);
      if (event.pointerType !== "pen") return;
    }
    point(event, true);
    try {
      surface.current!.setPointerCapture?.(event.pointerId);
    } catch {
      // Gone already: its line is still drawn while it is over the page.
    }
    const bounds = surface.current!.getBoundingClientRect();
    const settings = otherEnd ? { ...draw.settings, tool: "eraser" as const } : draw.settings;
    const start = strokeStart(settings);
    const place = { left: bounds.left, top: bounds.top, scale: bounds.width / PAGE_WIDTH };
    const first = { ...place, pointer: event.pointerId, type: event.pointerType, began: event.timeStamp, start, rubbed: [] };
    const hand = takeUp(start.tool, place.scale, readingOf(native, first as unknown as Running));
    running.current = { ...first, hand };
    schedule();
  };

  const move = (event: PagePointer) => {
    point(event, true);
    const now = running.current;
    if (now?.pointer !== event.pointerId) return;
    const native = event.nativeEvent;
    const all = native.getCoalescedEvents?.() ?? [];
    let grown = false;
    for (const one of all.length ? all : [native]) grown = now.hand.move(readingOf(one, now)) || grown;
    if (grown) schedule();
  };

  const up = (event: PagePointer) => {
    const now = running.current;
    if (now?.pointer !== event.pointerId) return;
    now.hand.lift(readingOf(event.nativeEvent, now));
    end(true);
  };

  return (
    <div
      ref={surface}
      className="pen-surface"
      data-draws
      aria-hidden="true"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(event) => running.current?.pointer === event.pointerId && end(false)}
      onPointerLeave={(event) => point(event, false)}
      // A finger that rests asks for no menu, and no press here is the page's.
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => event.stopPropagation()}
    >
      <span ref={ring} className="pen-ring" hidden />
    </div>
  );
}
