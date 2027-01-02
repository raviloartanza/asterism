"use client";

/**
 * The frame about a selected item, on its own edge (DESIGN.md, Selection frame): engraved
 * corners of gold that size it, a handle at each side for the width of writing, and a small
 * star above that tilts it; round a sticker, a thin line of its own shape, with beads on it.
 * They are for a pointer: every one of their changes is also made
 * by a press in the properties panel and by a key.
 */
import { useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode } from "react";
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

/** Each mark drawn twice: a dark edge under it, so that it is seen on every paper. */
const cut = (d: string, gold: number) => (
  <>
    <path d={d} className="grip-edge" strokeWidth={gold + 2.5} />
    <path d={d} className="grip-gold" strokeWidth={gold} />
  </>
);
/** The elbow of a corner at the middle of its drawing, its arms running in along the edges. */
const CORNER = cut("M10 19 L10 10 L19 10", 2.5);
const MARKS: Record<Grip, ReactNode> = {
  nw: CORNER,
  ne: CORNER,
  se: CORNER,
  sw: CORNER,
  west: cut("M10 6 L10 14", 3),
  east: cut("M10 6 L10 14", 3),
  tilt: <path d="M10 1 Q11.4 8.6 19 10 Q11.4 11.4 10 19 Q8.6 11.4 1 10 Q8.6 8.6 10 1 Z" className="grip-star" />,
};
const TURNED: Partial<Record<Grip, number>> = { ne: 90, se: 180, sw: 270 };
/** On the line round a shape, which has no corners, what sizes it is a bead; one too small to
 *  hold its handles apart has them at the corners of its box, as everything else does. */
const BEAD = <circle cx="10" cy="10" r="4.75" className="grip-star" />;

type Held = {
  onPointerDown: (grip: Grip, event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
};

/** A photo and a sticker keep their shape: they have no handle at a side. */
export function SelectionFrame({ frame, touch, held, photo = false }: { frame: Frame; touch: boolean; held: Held; photo?: boolean }) {
  const { target, out } = REACH[touch ? "finger" : "mouse"];
  return (
    <div data-chrome aria-hidden="true" className="item-frame" style={{ transform: lie(frame) }}>
      {frame.line && (
        <svg className="frame-line" width="1" height="1">
          {["grip-edge", "grip-gold"].map((cut) => (
            <path key={cut} d={frame.line!.d} className={cut} transform={`scale(${frame.line!.x} ${frame.line!.y})`} />
          ))}
        </svg>
      )}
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
            <svg viewBox="0 0 20 20" width="20" height="20" style={TURNED[grip] ? { rotate: `${TURNED[grip]}deg` } : undefined}>
              {frame.places && across && down ? BEAD : MARKS[grip]}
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
    else if (frame.line) for (const path of child.children) path.setAttribute("transform", `scale(${frame.line.x} ${frame.line.y})`);
  }
}
