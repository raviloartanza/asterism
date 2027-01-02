"use client";

/**
 * The frame about a selected item, on its own edge (DESIGN.md, Selection frame): a thin gold line,
 * four rounded squares at its corners that size it, a round handle above that tilts it, and on
 * writing a short bar at each side for its width. A sticker and a cut-out have the line round
 * their own shape. They are for a pointer: every one of their changes is also made by a press in
 * the properties panel and by a key.
 */
import { useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode, type SVGProps } from "react";
import { GRIPS, placeOfGrip, REACH, type Frame, type Grip } from "./handles";

const COARSE = "(pointer: coarse)";
/** Whether the pointer is a finger: its targets are larger. */
export function useTouch() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia?.(COARSE);
      query?.addEventListener("change", changed);
      return () => query?.removeEventListener("change", changed);
    },
    () => window.matchMedia?.(COARSE).matches ?? false,
    () => false,
  );
}

const at = ({ x, y }: { x: number; y: number }) => `translate(${x}px, ${y}px)`;
const lie = (frame: Frame) => `${at(frame)} rotate(${frame.tilt}deg)`;

/** Each mark drawn twice: a dark edge under its white face and gold rim, so that it is seen on every paper. */
const mark = (Shape: "rect" | "circle", at: SVGProps<SVGRectElement & SVGCircleElement>) => (
  <>
    <Shape {...at} className="grip-edge" />
    <Shape {...at} className="grip-face" />
  </>
);
const SQUARE = mark("rect", { x: 5.5, y: 5.5, width: 9, height: 9, rx: 2.5 });
const BAR = mark("rect", { x: 7.5, y: 3, width: 5, height: 14, rx: 2.5 });
const ROUND = mark("circle", { cx: 10, cy: 10, r: 5 });
const MARKS: Record<Grip, ReactNode> = { nw: SQUARE, ne: SQUARE, se: SQUARE, sw: SQUARE, west: BAR, east: BAR, tilt: ROUND };

/** The line round what has no shape of its own: a square of one measure, sized as the frame is. */
const EDGES = "M-.5-.5H.5V.5H-.5Z";
const lineRound = (frame: Frame) => frame.line ?? { d: EDGES, x: frame.width, y: frame.height };
const scaleOf = (line: { x: number; y: number }) => `scale(${line.x} ${line.y})`;

type Held = {
  onPointerDown: (grip: Grip, event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
};

/** A photo and a sticker keep their shape: they have no handle at a side. */
export function SelectionFrame({ frame, touch, held, photo = false }: { frame: Frame; touch: boolean; held: Held; photo?: boolean }) {
  const { target, out } = REACH[touch ? "finger" : "mouse"];
  const line = lineRound(frame);
  return (
    <div data-chrome aria-hidden="true" className="item-frame" style={{ transform: lie(frame) }}>
      <svg className="frame-line" width="1" height="1">
        {["grip-edge", "grip-gold"].map((cut) => (
          <path key={cut} d={line.d} className={cut} transform={scaleOf(line)} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {(Object.keys(GRIPS) as Grip[]).filter((grip) => !photo || (grip !== "west" && grip !== "east")).map((grip) => {
        const [across, down] = GRIPS[grip];
        return (
          <span
            key={grip}
            data-grip={grip}
            data-corner={across && down ? true : undefined}
            className="item-grip"
            style={
              {
                transform: at(placeOfGrip(frame, grip, touch)),
                "--target": `${target}px`,
                // The mark lies on the frame's edge, inward of the middle of its target.
                "--in-x": `${-across * out}px`,
                "--in-y": `${-down * out}px`,
              } as CSSProperties
            }
            onPointerDown={(event) => held.onPointerDown(grip, event)}
            onPointerMove={held.onPointerMove}
            onPointerUp={held.onPointerUp}
            onPointerCancel={held.onPointerCancel}
          >
            <svg viewBox="0 0 20 20" width="20" height="20">
              {MARKS[grip]}
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/** Lays a frame that is on the page where it now belongs, by transforms alone: no layout. */
export function paintFrame(element: HTMLElement, frame: Frame, touch: boolean) {
  element.style.transform = lie(frame);
  for (const child of element.children as HTMLCollectionOf<HTMLElement>) {
    if (child.dataset.grip) child.style.transform = at(placeOfGrip(frame, child.dataset.grip as Grip, touch));
    else for (const path of child.children) path.setAttribute("transform", scaleOf(lineRound(frame)));
  }
}
