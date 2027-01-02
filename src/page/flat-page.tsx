"use client";

/**
 * The flat page: the page at rest, as the browser's own elements, laid over the 3D book.
 * Paper is painted by the same code that paints it on the sheet; text is real text.
 */
import {
  Fragment,
  type ComponentType,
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
import { TEXT_DEFAULTS } from "@/book/new";
import { ratioOf } from "@/book/photo";
import { inkOn, PAGE_HEIGHT, PAGE_WIDTH, type Item, type Page, type Paper, type Photo, type Sticker, type TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { DrawingHit, DrawingSheet } from "./drawing-item";
import { PenSurface } from "./pen-surface";
import { cutoutOf, outlineData, shapeFor } from "./cutouts";
import { foilFrame, paintFoil, type Metal } from "./foil";
import { sheetsOf, soaks } from "./ink";
import type { Draw } from "@/app/use-draw";
import { layoutLines, ruledUnder, tilted, topLeft, turned, type Point } from "./geometry";
import { FREE, guideMove, guidesOf, guideTilt, lean, PULL, type Held } from "./guides";
import { frameOf, GRIPS, pinched, scaled, turnedToward, widened, type Grip } from "./handles";
import { INVITATION, loadInvitation, paintInvitation } from "./invitation";
import { keptWithin, marginOf, movedWithin, outerOf } from "./item-box";
import { textStyle } from "./measure-lines";
import { paintGutterShade, paintPaper } from "./paper";
import { naturalSize } from "./photos";
import type { CropperProps } from "./cropper";
import { Print } from "./print";
import { paintFrame, SelectionFrame, useTouch } from "./selection-frame";
import { keptFrom, shownOn } from "./shown";
import { stickerFrame } from "./sticker-frame";
import { fontMetrics, overhang, placed, underlineOf } from "./text-metrics";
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
  /** Write is in use: the page waits for a press or a drag that starts a box. */
  tool?: boolean;
  /** What the crop is shown by, once it has been fetched. */
  Cropper?: ComponentType<CropperProps>;
  /** Takes up Draw again in a drawing of this page. */
  onDrawOn?: (itemId: string) => void;
  /** Draw is in use: the hand draws on the page, and its items are not taken. */
  draw?: Draw;
};

/** A pointer that travels less than this, in CSS pixels, has tapped. */
const TAP = 5;
/** How far a bar at a side of writing reaches inward of the frame it sits on, in px. */
const BAR_REACH = 3;
/** Two taps this close in time and place, in milliseconds and CSS pixels, are a double one. */
const TWICE = { within: 450, near: 24 };
const KEYS: Record<string, Step> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  "[": "tilt-left",
  "]": "tilt-right",
};
/** The keys that change the size of the letters, and by which way. */
const SIZES: Record<string, 1 | -1> = { "+": 1, "=": 1, "-": -1 };

let fontsSeen = 0;
/** The faces that have proved not to be had: their words are shown in the stand-in. */
const unfetched = new Set<string>();
const retell = new Set<() => void>();
/** A box's own face, without the stand-in named after it. */
const ownFace = (box: TextBox) => fontOf(box).replace(/,.*$/, "");

/** Whether a box's words can be shown as they will stay: in their own typeface, or never. */
const shows = (box: TextBox) => unfetched.has(ownFace(box)) || (document.fonts?.check(ownFace(box), box.text || "Aa") ?? true);

function ask(box: TextBox) {
  void loadTypeface(box).then((there) => {
    if (there !== false) return;
    unfetched.add(ownFace(box));
    retell.forEach((told) => told());
  });
}

/** Redraws the text once a typeface arrives, or will not: its measures change. */
function useFonts() {
  return useSyncExternalStore(
    (changed) => {
      const told = () => {
        fontsSeen++;
        changed();
      };
      retell.add(told);
      document.fonts?.addEventListener("loadingdone", told);
      return () => {
        retell.delete(told);
        document.fonts?.removeEventListener("loadingdone", told);
      };
    },
    () => fontsSeen,
    () => 0,
  );
}

const at = (item: Item): CSSProperties => {
  const box = outerOf(item);
  return {
    position: "absolute",
    left: box.x - box.width / 2,
    top: box.y - box.height / 2,
    width: box.width,
    height: box.height,
    transform: `rotate(${box.tilt}deg)`,
  };
};

/** The words as the drawn page sets them; with `underlinesOnly`, what lies under the text field. */
function Writing({ box, tone, underlinesOnly = false }: { box: TextBox; tone: Paper["tone"]; underlinesOnly?: boolean }) {
  const font = fontOf(box);
  const colour = pageColour(inkOn(box.colour, tone));
  const lines = layoutLines(box, fontMetrics(font, box.size));
  const { fontKerning, fontVariantLigatures, fontFeatureSettings } = textStyle(box);
  return (
    // A late typeface does not make the words jump: they are not shown in another first.
    <svg
      width={box.width}
      height={box.height}
      overflow="visible"
      visibility={shows(box) ? undefined : "hidden"}
      aria-hidden="true"
      focusable="false"
    >
      {lines.map((line, index) => {
        const under = box.underline && line.text ? underlineOf(line, box, font) : null;
        // Room between letters moves where a centred or a right line begins.
        const spaced = box.letterSpacing ? placed(line, box, font) : null;
        return (
          <g key={index} fill={colour}>
            {!underlinesOnly && (
              <text
                x={spaced ? spaced.x : line.x}
                y={line.baseline}
                textAnchor={spaced ? "start" : line.anchor}
                className="page-line"
                style={{ font, whiteSpace: "pre", fontKerning, fontVariantLigatures, fontFeatureSettings, letterSpacing: spaced?.spacing }}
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

/**
 * Writing in foil: the very picture drawPage lays down, at the screen's density, painted anew
 * only when what it shows changes. It lies still.
 */
function Foil({ box, finish, density, tone }: { box: TextBox; finish: Metal; density: number; tone: Paper["tone"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef("");
  const there = shows(box);
  const { x, y, width, height, pixels } = foilFrame(box, density);
  const { lines, typeface, size, weight, italic, underline, align, letterSpacing, lineSpacing } = box;
  const look = JSON.stringify([lines, typeface, size, weight, italic, underline, align, letterSpacing, lineSpacing, box.width, finish, density, there, tone]);
  useLayoutEffect(() => {
    if (painted.current === look) return;
    painted.current = look;
    if (there) paintFoil(canvas.current!, box, finish, density, tone);
    else canvas.current!.getContext("2d")?.clearRect(0, 0, pixels.width, pixels.height);
  });
  return (
    <canvas
      ref={canvas}
      width={pixels.width}
      height={pixels.height}
      aria-hidden="true"
      className="page-foil"
      style={{ left: x, top: y, width, height }}
    />
  );
}

/** What is pressed of a sticker: its paper, not the box round it. */
function StickerHit({ item }: { item: Sticker }) {
  const { width, height } = outerOf(item);
  const shape = shapeFor(item.cutout);
  return (
    <svg className="sticker-hit" width={width} height={height} aria-hidden="true" focusable="false">
      {shape ? (
        <path
          d={outlineData(shape)}
          transform={`translate(${width / 2} ${height / 2}) scale(${item.width / shape.box.width} ${item.height / shape.box.height})`}
        />
      ) : (
        <path d={`M0 0h${width}v${height}H0z`} />
      )}
    </svg>
  );
}

const NAMES = { text: "text box", photo: "photo", sticker: "sticker", drawing: "drawing" } as const;

/** What a screen reader calls an item: its words, its description, or its name. */
const named = (item: Item) => {
  if (item.kind === "text") return item.text || "New text box";
  if (item.kind === "photo") return item.description || "Photo";
  if (item.kind === "drawing") return item.description ? `Drawing: ${item.description}` : "Drawing";
  return cutoutOf(item.cutout)?.name || "Sticker";
};

/** How large an item is against what it was: writing by its letters, a picture by its width. */
const grown = (now: Item, start: Item) => (now.kind === "text" && start.kind === "text" ? now.size / start.size : now.width / start.width);

/** By reading order: from the top, and from the left within one line. */
const readingOrder = (a: Item, b: Item) => {
  const [first, second] = [topLeft(outerOf(a)), topLeft(outerOf(b))];
  return Math.abs(first.y - second.y) > 20 ? first.y - second.y : first.x - second.x;
};

type Gesture = {
  /** The item itself, one of its handles, or two fingers. */
  kind: "move" | "pinch" | Grip;
  pointer: number;
  from: Point;
  /** The item as it lay when it was taken, and as the drag has it now. */
  start: Item;
  now: Item;
  moved: boolean;
  wasSelected: boolean;
  /** What holds it: the guide lines it meets, and the level it leans to. */
  held: Held;
  /** Where two fingers lay when they took it. */
  fingers?: [Point, Point];
};

/**
 * The room a field has to spare beside a box's words (globals.css, `.page-field`). Chromium sets
 * words typed into a field a hair wider than the page measures them, and a box that follows its
 * words is only as wide as that measure: its last word would go under while it is written. Where
 * the page breaks no line of such a box the field has room on the side the words grow to, so that
 * it breaks none either, and no letter moves for it.
 */
function spareFor({ follows, align, size, lines, text }: TextBox) {
  const spare = follows && lines.length === text.split("\n").length ? size / 4 : 0;
  const right = align === "left" ? spare : align === "centre" ? spare / 2 : 0;
  return { "--spare-left": `${spare - right}px`, "--spare-right": `${right}px` };
}

export function FlatPage({ page, number, rect, pixels, spine, editing, invite = false, tool = false, Cropper, onDrawOn, draw }: FlatPageProps) {
  const fonts = useFonts();
  const section = useRef<HTMLElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLCanvasElement>(null);
  /** The last tap on an empty place, for a double one. */
  const tapped = useRef<{ at: number; x: number; y: number } | null>(null);
  /** The key held down on an item: its steps are one to take back. */
  const keyHold = useRef<object>({});
  /** The drag that gives a new box its width. */
  const reach = useRef<{ pointer: number; from: Point; to: number; moved: boolean } | null>(null);
  const reachLine = useRef<HTMLDivElement>(null);
  /** The canvases a line is painted on while it is drawn. */
  const liveUnder = useRef<HTMLCanvasElement>(null);
  const liveOver = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [dragged, setDragged] = useState<Item | null>(null);
  /** The last tap on a selected photo, for a double one, which crops it. */
  const tappedItem = useRef<{ at: number; id: string } | null>(null);
  const scale = rect.width / PAGE_WIDTH;
  /** Pixels of the screen to a page unit. */
  const density = pixels.width / PAGE_WIDTH;

  const selection = editing.selection?.pageId === page.id ? editing.selection : null;
  const draft = selection?.draft ?? null;

  const boxes: Item[] = [...page.items];
  if (draft) {
    const index = boxes.findIndex((box) => box.id === draft.id);
    if (index < 0) boxes.push(draft);
    else boxes[index] = draft;
  }
  // As they are seen: on this paper's lines, but for one that is being dragged.
  const shown = boxes.map((box) => (dragged?.id === box.id ? dragged : shownOn(box, page.paper)));
  const chosen = selection && shown.find((box) => box.id === selection.itemId);
  const touch = useTouch();
  /** The crop under way on this page, once the code that shows it is here. */
  const cropping = Cropper ? selection?.crop : undefined;
  const cropped = cropping?.item.id;
  // An item's place among the others, two steps to each: a live line lies between them.
  const stack = (id: string) => (boxes.findIndex((box) => box.id === id) + 1) * 2;
  /** The level of the drawing the next line joins; over everything where it begins one. */
  const into = draw?.target(page.id);
  const liveAt = into ? stack(into.id) : 2000;
  /** The print whose mount comes back, just after its crop. */
  const [wasCropped, setWasCropped] = useState(cropped);
  const [returning, setReturning] = useState<string>();
  if (cropped !== wasCropped) {
    setWasCropped(cropped);
    if (wasCropped) setReturning(wasCropped);
  }
  useEffect(() => {
    // The keyboard goes back to the photo from the crop that has gone.
    const item = returning && section.current?.querySelector<HTMLElement>(`[data-item="${returning}"]`);
    if (item && document.activeElement === document.body) item.focus({ preventScroll: true });
  }, [returning]);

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
    page.items.forEach((item) => item.kind === "text" && ask(item));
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
  /** The marker's sheet of a drawing, which lies beside it. */
  const underOf = (id: string) => section.current?.querySelector<HTMLElement>(`[data-under="${id}"]`);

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

  const onEmpty = (event: { target: EventTarget }) => !(event.target as Element).closest("[data-item], [data-chrome]");

  const reachFrom = (event: PointerEvent) => {
    if (!tool || event.button !== 0 || !event.isPrimary || !onEmpty(event)) return;
    reach.current = { pointer: event.pointerId, from: point(event), to: 0, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  /** Shows how wide the box will be, as a rule of one line along the drag. */
  const reachTo = (event: PointerEvent) => {
    const held = reach.current;
    const line = reachLine.current;
    if (!held || !line || held.pointer !== event.pointerId) return;
    held.to = point(event).x;
    held.moved ||= Math.abs(held.to - held.from.x) * scale >= TAP;
    if (!held.moved) return;
    const half = (TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing) / 2;
    line.hidden = false;
    line.style.transform = `translate(${Math.min(held.from.x, held.to) * scale}px, ${(held.from.y - half) * scale}px)`;
    line.style.width = `${Math.abs(held.to - held.from.x) * scale}px`;
    line.style.height = `${half * 2 * scale}px`;
  };

  /** A drag that is over, or was taken away. */
  const reachEnd = () => {
    reach.current = null;
    if (reachLine.current) reachLine.current.hidden = true;
  };

  const reachUp = (event: PointerEvent) => {
    const held = reach.current;
    if (!held || held.pointer !== event.pointerId) return;
    reachEnd();
    if (!held.moved) return;
    const at = { x: Math.min(held.from.x, held.to), y: held.from.y };
    writeNow(() => editing.write(page.id, at, false, Math.abs(held.to - held.from.x)));
    // The click that follows the drag is none.
    pinchedJust.current = true;
  };

  /**
   * With Write in use, a press on an empty place starts a box there. An empty hand only lets
   * go of what is selected; a double click, or a double tap, writes without the tool.
   */
  const onPageClick = (event: MouseEvent) => {
    if (!onEmpty(event)) return;
    const last = tapped.current;
    tapped.current = { at: event.timeStamp, x: event.clientX, y: event.clientY };
    const twice =
      last &&
      event.timeStamp - last.at < TWICE.within &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < TWICE.near;
    if (!tool && !twice) return editing.finish();
    tapped.current = null;
    writeNow(() => editing.write(page.id, point(event)));
  };

  const onPageKey = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || event.key !== "Enter") return;
    event.preventDefault();
    writeNow(() => editing.write(page.id, nextPlace(page)));
  };

  /** The keyboard to the item bar, where there is one. */
  const toBar = () => {
    const piece = document.querySelector<HTMLElement>("[data-item-bar]:not([data-ghost]) [tabindex='0']");
    piece?.focus();
    return Boolean(piece);
  };

  /** Bold, italic, and underline by their usual keys act on the whole box (PRD FR-49). */
  const faceKey = (event: KeyboardEvent, box: TextBox) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return false;
    const act = {
      b: () => editing.bold(page.id, box.id),
      i: () => editing.italic(page.id, box.id),
      u: () => editing.look(page.id, box.id, { underline: !box.underline }),
    }[event.key.toLowerCase()];
    if (!act) return false;
    // Also where the typeface has no such face: the browser's own command is not wanted.
    event.preventDefault();
    event.stopPropagation();
    act();
    return true;
  };

  const crop = (item: Photo) => void naturalSize(item.photo).then((natural) => natural && editing.startCrop(page.id, item.id, natural));

  const onBoxKey = (event: KeyboardEvent, box: Item) => {
    // While Draw is in use no key moves or removes what is on the page.
    if (draw) return;
    if (event.target !== event.currentTarget || (box.kind === "text" && faceKey(event, box))) return;
    const remove = () => {
      section.current?.focus();
      editing.remove(page.id, box.id);
    };
    const others: Record<string, () => void> = {
      Delete: remove,
      Backspace: remove,
      ...(box.kind === "text" && { Enter: () => writeNow(() => editing.edit(page.id, box.id)) }),
      ...(box.kind === "photo" && { Enter: () => crop(box) }),
      ...(box.kind === "drawing" && onDrawOn && { Enter: () => onDrawOn(box.id) }),
      Escape: () => {
        section.current?.focus();
        editing.finish();
      },
    };
    // The item bar comes next after its item.
    if (event.key === "Tab" && !event.shiftKey && toBar()) return event.preventDefault();
    const step = KEYS[event.key];
    const size = SIZES[event.key];
    if (!event.repeat) keyHold.current = {};
    const hold = keyHold.current;
    const action = step
      ? () => editing.arrange(page.id, box.id, step, { fine: event.altKey, held: event.repeat, hold })
      : size
        ? () => editing.resize(page.id, box.id, size * (event.altKey ? 1 : 8), hold)
        : others[event.key];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
  };

  const begin = (kind: Gesture["kind"], event: PointerEvent, box: Item) => {
    if (event.button !== 0) return;
    gesture.current = {
      kind,
      pointer: event.pointerId,
      from: point(event),
      start: box,
      now: box,
      moved: false,
      wasSelected: selection?.itemId === box.id,
      held: FREE,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  /** Draws the guide lines that hold the box, and takes the others away. */
  const guide = ({ x, y }: Pick<Held, "x" | "y">) => {
    for (const [axis, at] of [["x", x], ["y", y]] as const) {
      const line = section.current!.querySelector<HTMLElement>(`[data-guide="${axis}"]`);
      if (!line) continue;
      line.toggleAttribute("data-on", at !== null);
      if (at !== null) line.style.transform = `translate${axis.toUpperCase()}(${at * scale}px)`;
    }
  };

  /**
   * What the frame goes round: an item's box, and for writing also the ink that leans out of it
   * and the 3 px that the bars on its two sides reach inward.
   */
  const leaning = (item: Item) => {
    const box = outerOf(item);
    return item.kind === "text" ? { ...box, width: box.width + 2 * (overhang(item, fontOf(item)) + BAR_REACH / scale) } : box;
  };

  /** Where the frame of an item lies; `held` is the item as a drag took it. */
  const frameFor = (item: Item, held?: Item) =>
    item.kind === "sticker"
      ? stickerFrame(item, scale, touch, held as Sticker | undefined)
      : frameOf(leaning(item), scale, touch);

  /**
   * Shows the box as the drag has it, by transforms alone, so that a frame of it costs no
   * layout. A change of width breaks the words anew: that alone is drawn over again.
   */
  const paint = ({ kind, start, now }: Gesture) => {
    if (kind === "west" || kind === "east") return setDragged(now);
    const item = elementOf(now.id);
    if (!item) return;
    const transform = `translate(${now.x - start.x}px, ${now.y - start.y}px) rotate(${now.tilt}deg) scale(${grown(now, start)})`;
    item.style.transform = transform;
    const under = underOf(now.id);
    if (under) under.style.transform = transform;
    const frame = section.current!.querySelector<HTMLElement>(".item-frame");
    if (frame) paintFrame(frame, frameFor(now, start), touch);
  };

  /** Puts what was painted over back as the page was drawn, before the page is drawn anew. */
  const unpaint = ({ start, moved: painted }: Gesture) => {
    delete section.current!.dataset.gesture;
    guide(FREE);
    if (!painted) return;
    for (const element of [elementOf(start.id), underOf(start.id)]) {
      if (element) element.style.transform = `rotate(${start.tilt}deg)`;
    }
    const frame = section.current!.querySelector<HTMLElement>(".item-frame");
    if (frame) paintFrame(frame, frameFor(start), touch);
    setDragged(null);
  };

  /** The first movement past a tap: from here on it is a drag. */
  const takeUp = (held: Gesture) => {
    held.moved = true;
    section.current!.dataset.gesture = held.kind;
    // Tilted text goes free of its paper's lines: drawn so at once, to be turned from there.
    const own = boxes.find((box) => box.id === held.start.id)!;
    if (held.kind === "tilt" && own.kind === "text" && ruledUnder(own, page.paper)) {
      held.start = keptFrom(held.start, own);
      flushSync(() => setDragged(held.start));
    }
  };

  /** The box as the drag to `to` makes it, leaning onto what it meets unless `free`. */
  const dragTo = ({ kind, start, from, held }: Gesture, to: Point, free: boolean): { box: Item; held: Held } => {
    let by = { x: to.x - from.x, y: to.y - from.y };
    const around = { others: shown.filter((box) => box.id !== start.id).map(outerOf), paper: page.paper };
    const pull = PULL[touch ? "finger" : "mouse"];
    if (kind === "move") {
      const raw = movedWithin(start, by.x, by.y);
      return free ? { box: raw, held: FREE } : guideMove(raw, around, held, pull);
    }
    if (kind === "tilt") {
      const angle = turnedToward(start, to);
      const level = free ? angle : guideTilt(angle, held.tilt);
      return { box: keptWithin(tilted(start, level)), held: { ...FREE, tilt: level % 45 ? null : level } };
    }
    // A side or a corner that is dragged leans onto the lines too, while the box stands level.
    const [across, down] = GRIPS[kind as Grip];
    const level = !free && start.tilt === 0;
    const lines = level ? guidesOf(around) : null;
    // The outer edge is what meets the lines: a white border reaches past the print.
    const margin = marginOf(start);
    const corner = { x: start.x + across * (start.width / 2 + margin), y: start.y + down * (start.height / 2 + margin) };
    if ((kind === "west" || kind === "east") && start.kind === "text") {
      const width = (box: TextBox, wide: number) => editing.reflowed(box, wide);
      const near = lines && lean([corner.x + by.x], lines.x, held.x, pull);
      if (near) by = { ...by, x: by.x + near.by };
      return { box: widened(start, kind, by, width), held: { ...FREE, x: near?.at ?? null } };
    }
    const nearX = lines && lean([corner.x + turned(by, 0).x], lines.x, held.x, pull);
    const nearY = lines && lean([corner.y + by.y], lines.y, held.y, pull);
    const near = nearX && (!nearY || Math.abs(nearX.by) <= Math.abs(nearY.by)) ? "x" : nearY ? "y" : null;
    if (!near) return { box: scaled(start, kind as Grip, by), held: FREE };
    // How large the item is when that edge of it lies on the line, from the corner across.
    const at = (near === "x" ? nearX : nearY)!.at;
    const way = near === "x" ? across : down;
    const side = near === "x" ? across * start.width : down * start.height;
    const anchor = corner[near] - way * margin - side;
    let k = (at - anchor - way * margin) / side;
    // A mount, or a sticker's edge, grows with its picture: what it adds is taken again at
    // the size found.
    if (start.kind !== "text") {
      for (let round = 0; round < 2; round++) {
        const then = marginOf({ ...start, width: start.width * k, height: start.height * k });
        k = (at - anchor - way * then) / side;
      }
    }
    const exact = { x: (k - 1) * across * start.width, y: (k - 1) * down * start.height };
    return { box: scaled(start, kind as Grip, exact, true), held: { ...FREE, [near]: at } };
  };

  const follow = (event: PointerEvent) => {
    const held = gesture.current;
    if (!held || held.kind === "pinch" || held.pointer !== event.pointerId) return;
    const now = point(event);
    const travelled = Math.hypot(now.x - held.from.x, now.y - held.from.y) * scale;
    if (!held.moved && travelled < TAP) return;
    if (!held.moved) takeUp(held);
    const next = dragTo(held, now, event.altKey);
    held.now = next.box;
    held.held = next.held;
    paint(held);
    guide(next.held);
  };

  const release = () => {
    const held = gesture.current;
    if (!held?.moved) return;
    unpaint(held);
    editing.change(page.id, held.now);
  };

  /** A tap, after any drag: the first selects, the next one writes, and two on a photo crop it. */
  const tapBox = (box: Item, time: number) => {
    const held = gesture.current;
    gesture.current = null;
    if (held?.moved) return;
    if (box.kind === "photo") {
      const last = tappedItem.current;
      tappedItem.current = { at: time, id: box.id };
      // Only of one already selected: one let go of, or removed and brought back, begins again.
      if (held?.wasSelected && last?.id === box.id && time - last.at < TWICE.within) return crop(box);
    }
    if (box.kind === "drawing" && onDrawOn) {
      const last = tappedItem.current;
      tappedItem.current = { at: time, id: box.id };
      if (held?.wasSelected && last?.id === box.id && time - last.at < TWICE.within) return onDrawOn(box.id);
    }
    if (held?.wasSelected && box.kind === "text") writeNow(() => editing.edit(page.id, box.id));
    else elementOf(box.id)?.focus();
  };

  const dropHandle = () => {
    release();
    gesture.current = null;
  };

  /** A drag the system takes away leaves the box where it was. */
  const cancel = () => {
    if (gesture.current) unpaint(gesture.current);
    gesture.current = null;
  };

  const grips = {
    onPointerDown(grip: Grip, event: PointerEvent) {
      // The field keeps its focus while a handle is held.
      event.preventDefault();
      event.stopPropagation();
      if (chosen) begin(grip, event, chosen);
    },
    onPointerMove: follow,
    onPointerUp: dropHandle,
    onPointerCancel: cancel,
  };

  /* Two fingers on the page size and tilt the selected item, wherever on the page they are:
     a line of writing on a phone holds no two fingers. */
  const fingers = useRef(new Map<number, Point>());
  const pinchedJust = useRef(false);
  const both = () => [...fingers.current.values()].slice(0, 2) as [Point, Point];

  const fingerDown = (event: PointerEvent) => {
    // While the photo is cropped, the fingers are the crop's: two of them enlarge the picture.
    if (event.pointerType !== "touch" || cropping) return;
    if (event.isPrimary) {
      fingers.current.clear();
      pinchedJust.current = false;
    }
    fingers.current.set(event.pointerId, point(event));
    if (fingers.current.size !== 2 || !chosen) return;
    // The second finger takes the item from the drag the first may have begun.
    cancel();
    event.stopPropagation();
    gesture.current = {
      kind: "pinch",
      pointer: event.pointerId,
      from: point(event),
      start: chosen,
      now: chosen,
      moved: false,
      wasSelected: true,
      held: FREE,
      fingers: both(),
    };
  };

  const fingerMove = (event: PointerEvent) => {
    if (!fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, point(event));
    const held = gesture.current;
    if (held?.kind !== "pinch") return;
    event.stopPropagation();
    if (!held.moved) takeUp(held);
    const next = pinched(held.start, held.fingers!, both());
    const tilt = guideTilt(next.tilt, held.held.tilt);
    held.held = { ...FREE, tilt: tilt % 45 ? null : tilt };
    held.now = { ...next, tilt };
    paint(held);
  };

  const fingerUp = (event: PointerEvent) => {
    if (!fingers.current.delete(event.pointerId) || gesture.current?.kind !== "pinch") return;
    event.stopPropagation();
    release();
    gesture.current = null;
    // What the lifting fingers make of themselves is no tap.
    pinchedJust.current = true;
  };

  return (
    <section
      ref={section}
      role="group"
      aria-label={draw ? `Page ${number}` : `Page ${number}. Press Enter to write.`}
      tabIndex={0}
      data-page={page.id}
      data-writes={tool || undefined}
      className="flat-page absolute focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      onPointerDownCapture={fingerDown}
      onPointerMoveCapture={fingerMove}
      onPointerUpCapture={fingerUp}
      onPointerCancelCapture={fingerUp}
      onClickCapture={(event) => {
        if (!pinchedJust.current) return;
        pinchedJust.current = false;
        event.stopPropagation();
      }}
      onPointerDown={(event) => {
        pinchedJust.current = false;
        reachFrom(event);
      }}
      onPointerMove={reachTo}
      onPointerUp={reachUp}
      onPointerCancel={reachEnd}
      onLostPointerCapture={reachEnd}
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
      <div
        className="absolute top-0 left-0 origin-top-left"
        // `--reach` is a finger's 44 px in the page's units, for a box smaller than that.
        style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})`, "--reach": `${44 / scale}px` } as CSSProperties}
      >
        <canvas ref={paper} width={pixels.width} height={pixels.height} className="absolute inset-0 size-full" aria-hidden="true" />
        {[...shown].sort(readingOrder).map((box) => (
          <Fragment key={box.id}>
          {box.kind === "drawing" && sheetsOf(box.strokes).includes("marker") && (
            <div
              data-under={box.id}
              data-soaks={soaks(page.paper.tone) || undefined}
              className="page-under"
              style={{ ...at(box), zIndex: stack(box.id) - 1 }}
              aria-hidden="true"
            >
              <DrawingSheet drawing={box} sheet="marker" tone={page.paper.tone} density={density} />
            </div>
          )}
          <div
            data-item={box.id}
            role="group"
            aria-roledescription={NAMES[box.kind]}
            aria-label={named(box)}
            aria-describedby={`keys-${box.kind}-${page.id}`}
            // A small one keeps a finger's reach round it (editor.css).
            data-sticker={box.kind === "sticker" ? (Math.min(box.width, box.height) * scale < 44 ? "small" : "true") : undefined}
            data-drawing={box.kind === "drawing" || undefined}
            // While Draw is in use no item is taken, by the keyboard either.
            tabIndex={draw ? -1 : 0}
            className="page-box cursor-move touch-none outline-none"
            style={{
              ...at(box),
              zIndex: stack(box.id),
              // The crop stands where it stood.
              visibility: box.id === cropped ? "hidden" : undefined,
            }}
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
            onClick={(event) => {
              if (draft?.id !== box.id) tapBox(box, event.timeStamp);
            }}
          >
            {box.kind === "photo" ? (
              <>
                {/* Under the one that fades in, the print without its mount, so that only the
                    mount is seen to come. */}
                {returning === box.id && <Print key="bare" item={{ ...box, mount: "none" }} tone={page.paper.tone} density={density} />}
                <Print
                  key="print"
                  item={box}
                  tone={page.paper.tone}
                  density={density}
                  onReturned={returning === box.id ? () => setReturning(undefined) : undefined}
                />
              </>
            ) : box.kind === "sticker" ? (
              <>
                <Print item={box} tone={page.paper.tone} density={density} />
                <StickerHit item={box} />
              </>
            ) : box.kind === "drawing" ? (
              <>
                {sheetsOf(box.strokes).includes("ink") && (
                  <DrawingSheet drawing={box} sheet="ink" tone={page.paper.tone} density={density} />
                )}
                <DrawingHit drawing={box} scale={scale} touch={touch} />
              </>
            ) : draft?.id === box.id ? (
              <>
                {/* Foil is shown as the drawn page lays it, under a field whose own letters are clear.
                    A field draws its underline its own way; the page's is drawn here instead. */}
                {box.finish !== "ink" ? (
                  <Foil box={box} finish={box.finish} density={density} tone={page.paper.tone} />
                ) : (
                  box.underline && <Writing box={box} tone={page.paper.tone} underlinesOnly />
                )}
                <textarea
                  ref={field}
                  aria-label="Text"
                  className="page-field absolute top-0 left-0 cursor-text touch-auto resize-none overflow-hidden border-0 bg-transparent outline-none"
                  style={
                    {
                      ...textStyle(box),
                      "--field-width": `${box.width}px`,
                      "--field-room": `${box.size}px`,
                      ...spareFor(box),
                      // A line to spare below, so that the field never scrolls what it holds.
                      height: box.height + box.size * (box.lineSpacing + 2),
                      color: box.finish === "ink" ? pageColour(inkOn(box.colour, page.paper.tone)) : "transparent",
                      caretColor: pageColour(inkOn(box.colour, page.paper.tone)),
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
                    if (faceKey(event, box)) return;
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
            ) : box.finish !== "ink" ? (
              <Foil box={box} finish={box.finish} density={density} tone={page.paper.tone} />
            ) : (
              <Writing box={box} tone={page.paper.tone} />
            )}
          </div>
          </Fragment>
        ))}
        {draw && (
          <>
            <canvas
              ref={liveUnder}
              width={pixels.width}
              height={pixels.height}
              className="page-live page-under"
              data-soaks={soaks(page.paper.tone) || undefined}
              style={{ zIndex: liveAt - 1 }}
              aria-hidden="true"
            />
            <canvas ref={liveOver} width={pixels.width} height={pixels.height} className="page-live" style={{ zIndex: liveAt }} aria-hidden="true" />
          </>
        )}
        {Cropper && cropping && (
          <Cropper
            item={cropping.item}
            natural={cropping.natural}
            ratio={ratioOf(cropping.shape, cropping.natural)}
            scale={scale}
            onChange={editing.cropTo}
            onDone={() => editing.finish(true)}
            onCancel={editing.cancelCrop}
          />
        )}
      </div>
      {invite && <p className="sr-only">{INVITATION}</p>}
      {(
        [
          ["text", "Enter writes in it, "],
          ["photo", "Enter crops it, "],
          ["sticker", ""],
          ["drawing", onDrawOn ? "Enter draws on it, " : ""],
        ] as const
      ).map(([kind, enter]) => (
        <p key={kind} id={`keys-${kind}-${page.id}`} hidden>
          Arrow keys move it, plus and minus change its size, square brackets tilt it, {enter}Tab reaches its
          bar, and Delete removes it.
        </p>
      ))}
      <canvas
        ref={shade}
        width={pixels.width}
        height={pixels.height}
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      />
      {tool && <div ref={reachLine} aria-hidden="true" className="write-reach" hidden />}
      {draw && <PenSurface page={page} scale={scale} density={density} draw={draw} under={liveUnder} over={liveOver} />}
      {chosen && (
        <>
          <div aria-hidden="true" data-guide="x" className="guide" />
          <div aria-hidden="true" data-guide="y" className="guide" />
        </>
      )}
      {chosen && !cropping && <SelectionFrame frame={frameFor(chosen)} touch={touch} held={grips} photo={chosen.kind !== "text"} />}
    </section>
  );
}
