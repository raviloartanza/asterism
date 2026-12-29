"use client";

/**
 * The flat page: the page at rest, as the browser's own elements, laid over the 3D book.
 * Paper is painted by the same code that paints it on the sheet; text is real text.
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import type { Rect } from "@/book/open-book";
import { inkOn, PAGE_HEIGHT, PAGE_WIDTH, type Page, type Paper, type TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { layoutLines, moved, tilted, topLeft, turned, type Point } from "./geometry";
import { INVITATION, loadInvitation, paintInvitation } from "./invitation";
import { textStyle } from "./measure-lines";
import { paintGutterShade, paintPaper } from "./paper";
import { keptFrom, shownOn } from "./shown";
import { fontMetrics, underlineOf } from "./text-metrics";
import { fontOf, loadTypeface } from "./typefaces";
import { nextPlace, type Editing, type Step } from "./use-editing";

export type FlatPageProps = {
  page: Page;
  number: number;
  /** Where the page is, in CSS pixels, and its size in device pixels. */
  rect: Rect;
  pixels: { width: number; height: number };
  /** The side the spine is on. */
  spine: "left" | "right";
  editing: Editing;
  /** The invitation is printed on it (invitation.ts). */
  invite?: boolean;
};

/** A pointer that travels less than this, in CSS pixels, has tapped. */
const TAP = 5;
const KEYS: Record<string, Step> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  "+": "wider",
  "=": "wider",
  "-": "narrower",
  "[": "tilt-left",
  "]": "tilt-right",
};

let fontsSeen = 0;
/** Redraws the text once a typeface arrives: its measures change. */
function useFonts() {
  return useSyncExternalStore(
    (changed) => {
      const told = () => {
        fontsSeen++;
        changed();
      };
      document.fonts?.addEventListener("loadingdone", told);
      return () => document.fonts?.removeEventListener("loadingdone", told);
    },
    () => fontsSeen,
    () => 0,
  );
}

const at = (box: TextBox): CSSProperties => ({
  position: "absolute",
  left: box.x - box.width / 2,
  top: box.y - box.height / 2,
  width: box.width,
  height: box.height,
  transform: `rotate(${box.tilt}deg)`,
});

/** The words as the drawn page sets them; with `underlinesOnly`, what lies under the text field. */
function Writing({ box, tone, underlinesOnly = false }: { box: TextBox; tone: Paper["tone"]; underlinesOnly?: boolean }) {
  const font = fontOf(box);
  const colour = pageColour(inkOn(box.colour, tone));
  const lines = layoutLines(box, fontMetrics(font, box.size));
  return (
    <svg width={box.width} height={box.height} overflow="visible" aria-hidden="true" focusable="false">
      {lines.map((line, index) => {
        const under = box.underline && line.text ? underlineOf(line, box, font) : null;
        return (
          <g key={index} fill={colour}>
            {!underlinesOnly && (
              <text
                x={line.x}
                y={line.baseline}
                textAnchor={line.anchor}
                className="page-line"
                style={{ font, whiteSpace: "pre", fontKerning: "normal" }}
              >
                {line.text}
              </text>
            )}
            {under && <rect {...under} />}
          </g>
        );
      })}
    </svg>
  );
}

/** By reading order: from the top, and from the left within one line. */
const readingOrder = (a: TextBox, b: TextBox) => {
  const [first, second] = [topLeft(a), topLeft(b)];
  return Math.abs(first.y - second.y) > 20 ? first.y - second.y : first.x - second.x;
};

type Gesture = {
  kind: "move" | "resize" | "tilt";
  from: Point;
  start: TextBox;
  now: TextBox;
  moved: boolean;
  wasSelected: boolean;
};

export function FlatPage({ page, number, rect, pixels, spine, editing, invite = false }: FlatPageProps) {
  const fonts = useFonts();
  const section = useRef<HTMLElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLCanvasElement>(null);
  const hadSelection = useRef(false);
  const gesture = useRef<Gesture | null>(null);
  const [dragged, setDragged] = useState<TextBox | null>(null);
  const scale = rect.width / PAGE_WIDTH;

  const selection = editing.selection?.pageId === page.id ? editing.selection : null;
  const draft = selection?.draft ?? null;

  const boxes = [...page.items];
  if (draft) {
    const index = boxes.findIndex((box) => box.id === draft.id);
    if (index < 0) boxes.push(draft);
    else boxes[index] = draft;
  }
  // As they are seen: on this paper's lines, but for one that is being dragged.
  const shown = boxes.map((box) => (dragged?.id === box.id ? dragged : shownOn(box, page.paper)));
  const chosen = selection && shown.find((box) => box.id === selection.itemId);

  useLayoutEffect(() => {
    const context = paper.current?.getContext("2d");
    if (!context) return;
    context.setTransform(pixels.width / PAGE_WIDTH, 0, 0, pixels.height / PAGE_HEIGHT, 0, 0);
    paintPaper(context, page.paper, page.id);
  }, [page.paper, page.id, pixels.width, pixels.height]);

  useLayoutEffect(() => {
    const context = shade.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, pixels.width, pixels.height);
    if (invite) {
      context.save();
      context.scale(pixels.width / PAGE_WIDTH, pixels.height / PAGE_HEIGHT);
      paintInvitation(context, page.paper);
      context.restore();
    }
    paintGutterShade(context, spine, pixels);
    // Once its face has arrived it is painted again.
  }, [spine, pixels, invite, page.paper, fonts]);

  useEffect(() => {
    if (invite) void loadInvitation();
  }, [invite]);

  // A typeface is asked for by whatever shows it.
  useEffect(() => {
    page.items.forEach((box) => void loadTypeface(box));
  }, [page.items]);

  const field = useRef<HTMLTextAreaElement>(null);
  const caret = selection?.caret ?? null;
  // Writing begun from a tool takes the keyboard at once, inside the press that began it.
  const taken = selection?.take ? selection.itemId : null;
  useLayoutEffect(() => {
    const element = field.current;
    if (!taken || !element) return;
    element.focus({ preventScroll: true });
    element.setSelectionRange(element.value.length, element.value.length);
  }, [taken]);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.scrollTop = 0;
    if (caret !== null) element.setSelectionRange(caret, caret);
  });

  // A box that moved in the reading order takes its focus with it.
  useLayoutEffect(() => {
    if (selection && !selection.draft && document.activeElement === document.body) {
      section.current?.querySelector<HTMLElement>(`[data-item="${selection.itemId}"]`)?.focus();
    }
  });

  const point = (event: { clientX: number; clientY: number }): Point => {
    const box = section.current!.getBoundingClientRect();
    return { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale };
  };

  const elementOf = (id: string) => section.current?.querySelector<HTMLElement>(`[data-item="${id}"]`);

  /** Puts the caret in the field now, inside the tap, so that a phone shows its keyboard. */
  const writeNow = (start: () => void) => {
    flushSync(start);
    const element = field.current;
    element?.focus({ preventScroll: true });
    element?.setSelectionRange(element.value.length, element.value.length);
  };

  const close = () => {
    const id = selection?.itemId;
    flushSync(() => editing.finish(true));
    if (id) elementOf(id)?.focus();
  };

  const onPageClick = (event: MouseEvent) => {
    if ((event.target as Element).closest("[data-item], [data-chrome]")) return;
    // A tap beside what is being written ends it; the next tap starts another box.
    if (hadSelection.current) editing.finish();
    else writeNow(() => editing.write(page.id, point(event)));
    hadSelection.current = false;
  };

  const onPageKey = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || event.key !== "Enter") return;
    event.preventDefault();
    writeNow(() => editing.write(page.id, nextPlace(page)));
  };

  /** The keyboard to the item bar, where there is one. */
  const toBar = () => {
    const piece = document.querySelector<HTMLElement>("[data-item-bar] [tabindex='0']");
    piece?.focus();
    return Boolean(piece);
  };

  const onBoxKey = (event: KeyboardEvent, box: TextBox) => {
    if (event.target !== event.currentTarget) return;
    const remove = () => {
      section.current?.focus();
      editing.remove(page.id, box.id);
    };
    const others: Record<string, () => void> = {
      Delete: remove,
      Backspace: remove,
      Enter: () => writeNow(() => editing.edit(page.id, box.id)),
      Escape: () => {
        section.current?.focus();
        editing.finish();
      },
    };
    // The item bar comes next after its item.
    if (event.key === "Tab" && !event.shiftKey && toBar()) return event.preventDefault();
    const step = KEYS[event.key];
    const action = step ? () => editing.arrange(page.id, box.id, step, event.altKey) : others[event.key];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
  };

  const begin = (kind: Gesture["kind"], event: PointerEvent, box: TextBox) => {
    if (event.button !== 0) return;
    gesture.current = {
      kind,
      from: point(event),
      start: box,
      now: box,
      moved: false,
      wasSelected: selection?.itemId === box.id,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const follow = (event: PointerEvent) => {
    const held = gesture.current;
    if (!held) return;
    const now = point(event);
    const travelled = Math.hypot(now.x - held.from.x, now.y - held.from.y) * scale;
    if (!held.moved && travelled < TAP) return;
    held.moved = true;
    const { start } = held;
    if (held.kind === "move") {
      held.now = moved(start, now.x - held.from.x, now.y - held.from.y);
    } else if (held.kind === "resize") {
      const corner = topLeft(start);
      const across = turned({ x: now.x - corner.x, y: now.y - corner.y }, -start.tilt).x;
      held.now = editing.reflowed(held.now, across);
    } else {
      const angle = (Math.atan2(now.y - start.y, now.x - start.x) * 180) / Math.PI;
      const turnedTo = tilted(start, angle + 90);
      // Tilted text goes free of the lines at once.
      const own = boxes.find((box) => box.id === start.id)!;
      held.now = turnedTo.tilt ? keptFrom(turnedTo, own) : turnedTo;
    }
    setDragged(held.now);
  };

  const release = () => {
    const held = gesture.current;
    if (!held?.moved) return;
    setDragged(null);
    editing.change(page.id, held.now);
  };

  /** A tap, after any drag: the first selects, the next one writes. */
  const tapBox = (box: TextBox) => {
    const held = gesture.current;
    gesture.current = null;
    if (held?.moved) return;
    if (held?.wasSelected) writeNow(() => editing.edit(page.id, box.id));
    else elementOf(box.id)?.focus();
  };

  const holdHandle = (kind: "resize" | "tilt", event: PointerEvent, box: TextBox) => {
    // The field keeps its focus while a handle is held.
    event.preventDefault();
    event.stopPropagation();
    begin(kind, event, box);
  };

  const dropHandle = () => {
    release();
    gesture.current = null;
  };

  /** A drag the system takes away leaves the box where it was. */
  const cancel = () => {
    gesture.current = null;
    setDragged(null);
  };

  const unit = 1 / scale;

  return (
    <section
      ref={section}
      role="group"
      aria-label={`Page ${number}. Press Enter to write.`}
      tabIndex={0}
      data-page={page.id}
      className="flat-page absolute focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      onPointerDown={() => void (hadSelection.current = editing.current() !== null)}
      onClick={onPageClick}
      onKeyDown={onPageKey}
      onBlur={(event) => {
        // To the buttons that arrange the box, it stays selected.
        if (event.relatedTarget?.closest("[data-chrome]")) return;
        if (selection && !selection.draft && !event.currentTarget.contains(event.relatedTarget)) {
          editing.finish();
        }
      }}
    >
      <canvas ref={paper} width={pixels.width} height={pixels.height} className="absolute inset-0 size-full" aria-hidden="true" />
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
      >
        {[...shown].sort(readingOrder).map((box) => (
          <div
            key={box.id}
            data-item={box.id}
            role="group"
            aria-roledescription="text box"
            aria-label={box.text || "New text box"}
            aria-describedby={`keys-${page.id}`}
            tabIndex={0}
            className="page-box cursor-move touch-none outline-none"
            style={{ ...at(box), zIndex: boxes.findIndex((other) => other.id === box.id) + 1 }}
            onFocus={(event) => {
              if (event.target === event.currentTarget) editing.select(page.id, box.id);
            }}
            onKeyDown={(event) => onBoxKey(event, box)}
            onPointerDown={(event) => {
              if (draft?.id !== box.id) begin("move", event, box);
            }}
            onPointerMove={follow}
            onPointerUp={release}
            onPointerCancel={cancel}
            onClick={() => {
              if (draft?.id !== box.id) tapBox(box);
            }}
          >
            {draft?.id === box.id ? (
              <>
                {/* A field draws its underline its own way; the page's is drawn here instead. */}
                {box.underline && <Writing box={box} tone={page.paper.tone} underlinesOnly />}
                <textarea
                  ref={field}
                  aria-label="Text"
                  className="page-field absolute top-0 left-0 cursor-text touch-auto resize-none overflow-hidden border-0 bg-transparent outline-none"
                  style={
                    {
                      ...textStyle(box),
                      "--field-width": `${box.width}px`,
                      "--field-room": `${box.size}px`,
                      // A line to spare below, so that the field never scrolls what it holds.
                      height: box.height + box.size * (box.lineSpacing + 2),
                      color: pageColour(inkOn(box.colour, page.paper.tone)),
                      textAlign: box.align === "centre" ? "center" : box.align,
                    } as CSSProperties
                  }
                  value={box.text}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) =>
                    editing.type(event.target.value, (event.nativeEvent as InputEvent).isComposing)
                  }
                  onCompositionEnd={(event) => editing.type(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === "Tab" && !event.shiftKey && toBar()) event.preventDefault();
                    if (event.key === "Escape") {
                      event.preventDefault();
                      close();
                    }
                  }}
                  onBlur={(event) => {
                    // To a handle of this box, writing goes on; anywhere else, it ends.
                    if (event.relatedTarget?.closest("[data-chrome]")) return;
                    if (editing.current()?.draft?.id === box.id) editing.finish();
                  }}
                />
              </>
            ) : (
              <Writing box={box} tone={page.paper.tone} />
            )}
          </div>
        ))}
      </div>
      {invite && <p className="sr-only">{INVITATION}</p>}
      <p id={`keys-${page.id}`} hidden>
        Arrow keys move it, plus and minus change its width, square brackets tilt it, Enter writes in it, and
        Delete removes it.
      </p>
      <canvas
        ref={shade}
        width={pixels.width}
        height={pixels.height}
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      />
      {chosen && (
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
          style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
        >
          {/* The selection: a dashed cutting line, one handle for width, one for tilt. */}
          <div data-chrome style={{ ...at(chosen), "--unit": `${unit}px` } as CSSProperties} className="selection">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tilt the text box"
              className="selection-handle selection-tilt"
              onPointerDown={(event) => holdHandle("tilt", event, chosen)}
              onPointerMove={follow}
              onPointerUp={dropHandle}
              onPointerCancel={cancel}
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label="Resize the text box"
              className="selection-handle selection-size"
              onPointerDown={(event) => holdHandle("resize", event, chosen)}
              onPointerMove={follow}
              onPointerUp={dropHandle}
              onPointerCancel={cancel}
            />
          </div>
        </div>
      )}
    </section>
  );
}
