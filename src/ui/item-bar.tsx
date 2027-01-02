"use client";

/**
 * The item bar (DESIGN.md, The three places of an open book; PRD FR-19): what is used most on
 * the selected item, by its kind. A toolbar named after the item, reached from it with Tab.
 */
import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { inkOf } from "@/book/drawing";
import { facesOf, TYPEFACES } from "@/book/typefaces";
import { inkOn, SIZE, type Colour, type Finish, type Paper } from "@/book/types";
import { fontOf } from "@/page/typefaces";
import { BarPlate, type Plate } from "./bar-plate";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import type { Meaning } from "./icons/editor-meanings";
import { MOUNT_NAMES } from "./mount-choice";
import { weighing } from "./drawing-part";
import { OFFERS, type BarPiece, type DrawingActions, type ItemActions, type PhotoActions, type StickerActions, type TextActions } from "./offers";
import { swatchName } from "./swatches";
import { useBarPlace, type Stand } from "./use-bar-place";
import { useHold, type Held } from "./use-hold";

/** A step of the letters, in page units, and the fine one that Alt takes. */
const STEP = 8;


function Press({
  name,
  icon,
  pressed,
  off,
  press,
  ...more
}: {
  name: string;
  icon: Meaning;
  pressed?: boolean;
  off?: boolean;
  press: () => void;
  "data-details"?: boolean;
}) {
  return (
    <Button
      aria-label={name}
      data-tip={name}
      aria-pressed={pressed}
      variant="quiet"
      className="icon-key"
      disabled={off}
      // The item keeps the focus, and with it its selection.
      onPointerDown={(event) => event.preventDefault()}
      onClick={press}
      {...more}
    >
      <Icon of={icon} />
    </Button>
  );
}

function Stepper({ name, icon, off, step }: { name: string; icon: Meaning; off: boolean; step: Held }) {
  return (
    <Button aria-label={name} data-tip={name} variant="quiet" className="icon-key" disabled={off} {...useHold(step)}>
      <Icon of={icon} />
    </Button>
  );
}

/** A piece that opens its plate, and puts it away again. */
function Opener({
  ref,
  kind,
  label,
  open,
  press,
  children,
}: {
  ref: RefObject<HTMLButtonElement | null>;
  kind: Plate;
  label: string;
  open: boolean;
  press: (byKey: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Button
      ref={ref}
      aria-label={label}
      data-tip={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      variant="quiet"
      className={`bar-${kind}`}
      // The item keeps the focus, and with it its selection.
      onPointerDown={(event) => event.preventDefault()}
      onClick={(event) => press(event.detail === 0)}
    >
      {children}
    </Button>
  );
}

/** A dab of what the item is in: its ink, or a foil. */
function Dab({ colour, finish, tone }: { colour: Colour; finish: Finish; tone: Paper["tone"] }) {
  return (
    <span
      className="bar-dab"
      data-finish={finish}
      style={finish === "ink" ? { background: colour.startsWith("#") ? colour : `var(--color-${inkOn(colour, tone)})` } : undefined}
    />
  );
}

/** Whatever stands for the item on the page: its field while it is written. */
const itemOf = (id: string) => {
  const item = document.querySelector<HTMLElement>(`[data-item="${id}"]`);
  return item?.querySelector("textarea") ?? item;
};

/**
 * Says on the bar on which side more pieces follow, where it is longer than its room and slides
 * sideways, as on a narrow phone.
 */
function useMore() {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = row.current!;
    const look = () => {
      const left = element.scrollLeft > 1;
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      element.parentElement!.dataset.more = [left && "left", right && "right"].filter(Boolean).join(" ");
    };
    look();
    element.addEventListener("scroll", look, { passive: true });
    const sizes = window.ResizeObserver ? new ResizeObserver(look) : null;
    sizes?.observe(element);
    return () => {
      element.removeEventListener("scroll", look);
      sizes?.disconnect();
    };
  });
  return row;
}

/** One stop for Tab, and the arrows along the pieces (the toolbar pattern). */
function useToolbar(bar: RefObject<HTMLDivElement | null>, itemId: string) {
  const at = useRef(0);
  const pieces = () => [...bar.current!.querySelectorAll<HTMLButtonElement>("button:enabled")];
  useLayoutEffect(() => {
    const all = pieces();
    const stop = Math.min(at.current, all.length - 1);
    all.forEach((piece, index) => (piece.tabIndex = index === stop ? 0 : -1));
  });
  const go = (to: number) => {
    const all = pieces();
    const next = all[(to + all.length) % all.length];
    all.forEach((piece) => (piece.tabIndex = piece === next ? 0 : -1));
    at.current = all.indexOf(next);
    next.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const here = pieces().indexOf(event.target as HTMLButtonElement);
    const moves: Record<string, number> = { ArrowLeft: here - 1, ArrowRight: here + 1, Home: 0, End: -1 };
    if (event.key in moves) {
      event.preventDefault();
      return go(moves[event.key]);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      itemOf(itemId)?.focus();
    }
    if (event.key === "Tab") {
      // Onward from the item, as if the bar were part of it; back, to the item itself.
      itemOf(itemId)?.focus();
      if (event.shiftKey) event.preventDefault();
    }
  };
  return onKeyDown;
}

export function ItemBar({
  actions,
  detailed,
  onDetails,
  stand,
  Content,
  unreached,
  onPlate,
}: {
  actions: ItemActions;
  /** The properties panel is open. */
  detailed: boolean;
  onDetails: () => void;
  stand: Stand | null;
  /** What the bar's small plates hold, once its code is here: `onPlate` asks for it. */
  Content?: ComponentType<{ kind: Plate; actions: ItemActions }>;
  /** Said in the plate instead, where that code could not be had. */
  unreached?: ReactNode;
  onPlate?: () => void;
}) {
  const { item, paper } = actions;
  const [open, setOpen] = useState<{ kind: keyof typeof openers; byKey: boolean } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const typeface = useRef<HTMLButtonElement>(null);
  const colour = useRef<HTMLButtonElement>(null);
  const mount = useRef<HTMLButtonElement>(null);
  /** A press of a piece that has a plate: it is asked for, or put away again. */
  const press = (kind: keyof typeof openers) => (byKey: boolean) => {
    onPlate?.();
    setOpen(open?.kind === kind ? null : { kind, byKey });
  };
  const offer = OFFERS[item.kind];
  const bar = useBarPlace(stand);
  const row = useMore();
  const onKeyDown = useToolbar(bar, item.id);
  const its = item.kind === "text" ? item.text : item.kind === "sticker" ? (actions as StickerActions).name : item.description;
  const words = its.trim().replace(/\s+/g, " ").slice(0, 40);
  const common: Partial<Record<BarPiece, ReactNode>> = {
    copy: <Press key="copy" name="Duplicate" icon={icons.duplicate} press={actions.duplicate} />,
    remove: <Press key="remove" name="Remove" icon={icons.remove} press={actions.remove} />,
    details: <Press key="details" name="Details" icon={icons.details} pressed={detailed} press={onDetails} data-details />,
  };

  const pieces: Partial<Record<BarPiece, ReactNode>> = { ...common };
  if (item.kind === "photo") {
    const photo = actions as PhotoActions;
    pieces.crop = <Press key="crop" name="Crop" icon={icons.crop} press={photo.crop} />;
    pieces.mount = (
      <Opener key="mount" ref={mount} kind="mount" label={`Mount: ${MOUNT_NAMES[item.mount]}`} open={open?.kind === "mount"} press={press("mount")}>
        <Icon of={icons.mount} />
      </Opener>
    );
    pieces.cut = <Press key="cut" name="Cut out" icon={icons.cutOut} press={photo.cut} />;
  } else if (item.kind === "drawing") {
    const drawing = actions as DrawingActions;
    const ink = inkOf(item);
    pieces.colour = ink && (
      <Opener
        key="colour"
        ref={colour}
        kind="colour"
        label={`Colour: ${ink.finish === "ink" ? swatchName(ink.colour) : ink.finish === "gold" ? "Gold foil" : "Silver foil"}`}
        open={open?.kind === "colour"}
        press={press("colour")}
      >
        <Dab {...ink} tone={paper.tone} />
      </Opener>
    );
    pieces.width = (
      <span key="width" className="bar-size">
        <Stepper name="Thinner lines" icon={icons.minus} off={false} step={weighing(drawing.weigh, -1)} />
        <Stepper name="Thicker lines" icon={icons.add} off={false} step={weighing(drawing.weigh, 1)} />
      </span>
    );
  } else if (item.kind === "sticker") {
    pieces.forward = <Press key="forward" name="Bring forward" icon={icons.bringForward} off={actions.last} press={() => actions.order(1)} />;
    pieces.back = <Press key="back" name="Send back" icon={icons.sendBack} off={actions.first} press={() => actions.order(-1)} />;
  } else {
    const text = actions as TextActions;
    const faces = facesOf(item.typeface);
    const size = (by: 1 | -1) => (hold: object, fine: boolean) => actions.size(by * (fine ? 1 : STEP), hold);
    const face = TYPEFACES.find((typeface) => typeface.id === item.typeface)!.name;
    const ink = item.finish === "ink";
    // Its name in itself: the box is set in it, so nothing more is fetched.
    pieces.typeface = (
      <Opener key="typeface" ref={typeface} kind="typeface" label={`Typeface: ${face}`} open={open?.kind === "typeface"} press={press("typeface")}>
        {/* On a phone's bar there is room for a taste of it only. */}
        <span className="bar-face" style={{ font: fontOf({ ...item, size: 16 }) }}>
          {stand ? face : "Aa"}
        </span>
      </Opener>
    );
    pieces.colour = (
      <Opener
        key="colour"
        ref={colour}
        kind="colour"
        label={`Colour: ${ink ? swatchName(item.colour) : item.finish === "gold" ? "Gold foil" : "Silver foil"}`}
        open={open?.kind === "colour"}
        press={press("colour")}
      >
        <Dab colour={item.colour} finish={item.finish} tone={paper.tone} />
      </Opener>
    );
    pieces.size = (
      <span key="size" className="bar-size">
        <Stepper name="Smaller" icon={icons.minus} off={item.size <= SIZE.min} step={size(-1)} />
        <output className="bar-figure" aria-label={`Size ${Math.round(item.size)}`}>
          {Math.round(item.size)}
        </output>
        <Stepper name="Larger" icon={icons.add} off={item.size >= SIZE.max} step={size(1)} />
      </span>
    );
    pieces.bold = faces.bold && <Press key="bold" name="Bold" icon={icons.bold} pressed={item.weight >= 600} press={text.bold} />;
    pieces.italic = faces.italic && <Press key="italic" name="Italic" icon={icons.italic} pressed={item.italic} press={text.italic} />;
  }
  const openers = { typeface, colour, mount };
  /** The groups that have a piece for this item, a hairline between them. */
  const groups = offer.bar.map((group) => group.map((piece) => pieces[piece]).filter(Boolean)).filter((group) => group.length);

  return (
    <>
    <div
      ref={bar}
      role="toolbar"
      aria-label={words ? `${offer.name}: ${words}` : offer.name}
      data-chrome
      data-controls
      data-item-bar
      data-docked={!stand || undefined}
      className="item-bar plate"
      onKeyDown={onKeyDown}
    >
      <div ref={row} className="bar-row">
        {groups.map((group, index) => (
          <Fragment key={index}>
            {index > 0 && <span className="groove" aria-hidden="true" />}
            {group}
          </Fragment>
        ))}
      </div>
    </div>
      {open && (
        <BarPlate
          kind={open.kind}
          byKey={open.byKey}
          item={item.id}
          piece={openers[open.kind]}
          onClose={close}
        >
          {unreached || (Content && <Content kind={open.kind} actions={actions} />)}
        </BarPlate>
      )}
    </>
  );
}
