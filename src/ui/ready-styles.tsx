"use client";

/**
 * The eight ready styles as pieces of paper, each with "Clear skies" set in its style
 * (DESIGN.md, Ready Styles): in *Style* of the properties panel, in the left panel, and in the
 * row above a phone's bar. Their letters and paper are one picture (npm run ready-styles), so
 * that no typeface is fetched to show them.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { READY_STYLES, type StyleId, type StyleLook } from "@/book/styles";
import { TYPEFACES } from "@/book/typefaces";
import { durationOf } from "./dock";
import { Chosen } from "./swatches";
import { useMore } from "./use-more";
import { useTileDrag } from "./use-tile-drag";

/** How far a faded end of a phone's row reaches in (panels.css). */
const FADE = 40;

type Pieces = {
  ref?: Ref<HTMLDivElement>;
  /** The one marked, where pieces say which is in use. */
  marked?: StyleId | null;
  onPress: (style: (typeof READY_STYLES)[number], click: { detail: number }) => void;
  onHold?: (event: React.PointerEvent, style: (typeof READY_STYLES)[number]) => void;
};

function Pieces({ ref, marked, onPress, onHold }: Pieces) {
  return (
    <div ref={ref} role="group" aria-label="Ready styles" className="ready-styles" data-rises>
      {READY_STYLES.map((style, at) => (
        <button
          key={style.id}
          type="button"
          className="ready-style"
          data-style={style.id}
          aria-label={style.name}
          data-tip={style.name}
          aria-pressed={marked === undefined ? undefined : marked === style.id}
          style={{ "--at": at } as CSSProperties}
          // The box being written keeps the keyboard.
          onPointerDown={(event) => {
            event.preventDefault();
            onHold?.(event, style);
          }}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => onPress(style, event)}
        >
          {marked === style.id && <Chosen />}
        </button>
      ))}
    </div>
  );
}

/** Where a style's typeface cannot be had: it is said, and what was asked for is not lost. */
function useMissing() {
  const [missing, setMissing] = useState<string | null>(null);
  return {
    say: (there: boolean, { typeface }: StyleLook) =>
      setMissing(there === false ? TYPEFACES.find((one) => one.id === typeface)!.name : null),
    note: missing && (
      <p role="alert" className="panel-note">
        Couldn’t fetch {missing}. Check the connection and try again.
      </p>
    ),
  };
}

/** *Style* in the properties panel: a press gives the style to the selected text. */
export function StylePieces({ marked, wear }: { marked: StyleId | null; wear: (look: StyleLook) => Promise<boolean> }) {
  const { say, note } = useMissing();
  return (
    <>
      <Pieces marked={marked} onPress={({ look }) => void wear(look).then((there) => say(there, look))} />
      {note}
    </>
  );
}

/**
 * The section "Styles" of the left panel: a press puts a text box in that style on the page, and
 * so does dragging its piece there; a finger first holds it, as a photo in the catalogue.
 */
export function StyleCatalogue({
  touch,
  onPut,
  onLetGo,
}: {
  touch: boolean;
  /** Each says whether the style's typeface could be had. */
  onPut: (look: StyleLook) => Promise<boolean>;
  /** Let go at a point of the window; null where no page is. */
  onLetGo: (look: StyleLook, point: { x: number; y: number }) => Promise<boolean> | null;
}) {
  const list = useRef<HTMLDivElement>(null);
  const { say, note } = useMissing();
  /** The piece being carried, which leaves softly once the page has its box. */
  const carried = useRef<HTMLElement>(null);
  const drag = useTileDrag<(typeof READY_STYLES)[number]>({
    list,
    tile: (id) => `[data-style="${id}"]`,
    ghost: (piece) => {
      const box = piece.getBoundingClientRect();
      const ghost = document.createElement("span");
      ghost.className = "ready-style ready-ghost";
      Object.assign(ghost.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
      ghost.style.setProperty("--at", piece.style.getPropertyValue("--at"));
      carried.current = ghost;
      return ghost;
    },
    onLetGo: ({ look }, point) => {
      const placed = onLetGo(look, point);
      if (!placed) return false;
      void placed.then((there) => say(there, look));
      const out = { duration: durationOf("--duration-pop-out"), fill: "forwards" as const };
      return Promise.resolve(carried.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], out).finished);
    },
    watch: null,
  });
  return (
    <div className="catalogue" data-rises>
      <p className="hint">{touch ? "Tap a style to write with it." : "Click a style, or drag it onto the page."}</p>
      <Pieces
        ref={list}
        onHold={(event, style) => drag.press(event, style)}
        onPress={({ look }, click) => {
          if (!drag.swallowed(click)) void onPut(look).then((there) => say(there, look));
        }}
      />
      {note}
    </div>
  );
}

/**
 * The row above a phone's bar while Write is in use: a press takes that style for the next
 * text. It slides sideways, and says on which side more follow.
 */
export function StyleRow({ first, onTake }: { first: StyleId | null; onTake: (look: StyleLook) => Promise<boolean> }) {
  const [taken, setTaken] = useState(first);
  const { say, note } = useMissing();
  const row = useMore<HTMLDivElement>();
  // The marked piece is seen whole, clear of the faded ends: there from the first, and slid to
  // where a piece under one of them is pressed.
  const shown = useRef(false);
  useLayoutEffect(() => {
    const list = row.current!;
    const piece = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    const behavior = shown.current && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant";
    shown.current = true;
    if (!piece) return;
    const least = piece.offsetLeft + piece.offsetWidth + FADE - list.clientWidth;
    const most = piece.offsetLeft - FADE;
    const left = Math.max(0, Math.min(most, Math.max(least, list.scrollLeft)));
    if (left !== list.scrollLeft) list.scrollTo?.({ left, behavior });
  }, [row, taken]);
  return (
    <div data-chrome data-controls data-keep-clear data-solid className="style-row plate">
      <Pieces
        ref={row}
        marked={taken}
        onPress={({ id, look }) => {
          setTaken(id);
          void onTake(look).then((there) => say(there, look));
        }}
      />
      {note}
    </div>
  );
}
