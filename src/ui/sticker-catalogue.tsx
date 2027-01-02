"use client";

/**
 * The catalogue "Stickers" (DESIGN.md, Interface Components, Sticker sheet): the groups, each
 * a sheet of stickers in their own shapes. A press peels one off and presses it on the page,
 * and so does dragging it there; a finger first holds it, so that the list can be scrolled.
 * "My stickers" holds the visitor's own cut-outs, which are renamed and taken out here.
 */
import { useEffect, useRef, useState } from "react";
import { CUTOUT_NAME, type Cutout } from "@/book/types";
import { faded, pageColour } from "@/page/colours";
import { boundsOf } from "@/book/cut-line";
import { edgeOf } from "@/stickers/edge";
import { Button } from "./button";
import { CutoutArt, paperOn } from "./cutout-art";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { Packed } from "./packed";
import { peeled } from "./peel";
import { EmptyState } from "./states";
import { useTileDrag } from "./use-tile-drag";

/** The most a tile is high: a very upright sticker lies whole inside it. */
const HIGHEST = 176;
/** How long a pressed sticker's corner lifts before it is on its way. */
const PEEL = 180;

/** The shape of its paper's box, from its line alone: going round it waits until it is seen. */
const ratioOf = (cutout: Cutout) => {
  const { width, height } = boundsOf(cutout.line);
  const edge = edgeOf(width, height);
  return (height / 2 + edge) / (width / 2 + edge) || 1;
};

/** The sticker on its way off the sheet: the paper's back is the page's pale paper. */
function carried(picture: HTMLElement) {
  const made = peeled(picture as HTMLCanvasElement, {
    paper: pageColour("ivory"),
    shade: pageColour("brass"),
    shadow: faded(pageColour("black"), 0.38),
  });
  made.ghost.dataset.unit = picture.dataset.unit;
  return made;
}

function Editing({
  cutout,
  onRename,
  onTakeOut,
  onDone,
}: {
  cutout: Cutout;
  onRename: (name: string, hold: object) => void;
  onTakeOut: () => void;
  onDone: () => void;
}) {
  const [hold] = useState(() => ({}));
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  return (
    <div
      role="group"
      aria-label={`Rename or take out ${cutout.name || "this sticker"}`}
      className="sheet-editing"
      onKeyDown={(event) => {
        if (event.key !== "Escape" && event.key !== "Enter") return;
        event.preventDefault();
        event.stopPropagation();
        onDone();
      }}
    >
      <label className="description">
        <span>Name</span>
        <input
          ref={field}
          className="text-field"
          maxLength={CUTOUT_NAME}
          value={cutout.name}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => onRename(event.target.value, hold)}
        />
      </label>
      <div className="sheet-editing-actions">
        <Button variant="primary" className="px-4" onClick={onDone}>
          Done
        </Button>
        <Button className="px-3" onClick={onTakeOut}>
          Take out of My stickers
        </Button>
      </div>
    </div>
  );
}

export function StickerCatalogue({
  mine,
  touch,
  onPut,
  onLetGo,
  onRename,
  onTakeOut,
  onChoosePhoto,
}: {
  /** The cut-outs "My stickers" keeps, the newest first. */
  mine: readonly Cutout[];
  touch: boolean;
  /** Pressed: it goes on the page from where it is seen. */
  onPut: (cutout: Cutout, from: DOMRect) => void;
  /** Let go at a point of the window; false where no page is, else when it lies there. */
  onLetGo: (cutout: Cutout, point: { x: number; y: number }, from: DOMRect) => false | Promise<unknown>;
  onRename: (id: string, name: string, hold: object) => void;
  onTakeOut: (id: string) => void;
  /** The way to a first sticker: a photo to cut it from. */
  onChoosePhoto: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [edited, setEdited] = useState<string | null>(null);
  const editing = mine.find((cutout) => cutout.id === edited);
  const peel = useRef<ReturnType<typeof carried> | null>(null);
  const pressing = useRef(false);

  const drag = useTileDrag<Cutout>({
    list,
    tile: (id) => `[data-sticker-tile="${id}"]`,
    ghost: (picture) => (peel.current = carried(picture)).ghost,
    onLetGo: (cutout, point) => {
      const { ghost, flatten } = peel.current!;
      const placed = onLetGo(cutout, point, paperOn(ghost, cutout));
      if (placed) flatten();
      return placed;
    },
    watch: mine.length === 0,
  });

  /** Its corner lifts where it lies, and it is on its way. */
  const put = (cutout: Cutout) => {
    const tile = list.current?.querySelector<HTMLElement>(`[data-sticker-tile="${cutout.id}"]`);
    const picture = tile?.querySelector("canvas");
    if (!tile || !picture || pressing.current) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (calm) return onPut(cutout, paperOn(picture, cutout));
    pressing.current = true;
    const { ghost, flatten } = carried(picture);
    document.body.append(ghost);
    tile.setAttribute("data-lifted", "");
    window.setTimeout(() => {
      flatten();
      onPut(cutout, paperOn(ghost, cutout));
      ghost.remove();
      tile.removeAttribute("data-lifted");
      pressing.current = false;
    }, PEEL);
  };

  return (
    <div ref={list} className="catalogue sheet" data-rises>
      <section aria-labelledby="sheet-mine" className="sheet-group" data-rises>
        <h3 id="sheet-mine">My stickers</h3>
        {mine.length === 0 ? (
          <>
            <EmptyState icon={icons.stickers}>Cut one out of a photo: choose the photo, then Cut out.</EmptyState>
            <Button variant="primary" className="px-4" data-first onClick={onChoosePhoto}>
              <Icon of={icons.photos} />
              Choose a photo
            </Button>
          </>
        ) : (
          <>
            <p className="hint">{touch ? "Tap a sticker to put it on the page." : "Drag a sticker onto the page, or click it."}</p>
            {editing && (
              <Editing
                key={editing.id}
                cutout={editing}
                onRename={(name, hold) => onRename(editing.id, name, hold)}
                onTakeOut={() => {
                  setEdited(null);
                  onTakeOut(editing.id);
                  // The keyboard goes to the next sticker, or to the way to one.
                  requestAnimationFrame(() =>
                    list.current?.querySelector<HTMLElement>(`[data-sticker-tile]:not([data-sticker-tile="${editing.id}"]), [data-first]`)?.focus(),
                  );
                }}
                onDone={() => {
                  setEdited(null);
                  requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-edit="${editing.id}"]`)?.focus());
                }}
              />
            )}
            <div className="sheet-paper" data-rises>
              <Packed
              className="photo-grid"
              label="My stickers"
              most={HIGHEST}
              tiles={mine.map((cutout) => {
                // Never so low that it is hard to take.
                const ratio = Math.max(0.36, ratioOf(cutout));
                const name = cutout.name || "Sticker";
                return {
                  key: cutout.id,
                  ratio,
                  children: (
                    <>
                      <button
                        type="button"
                        className="sheet-tile"
                        data-sticker-tile={cutout.id}
                        aria-label={`Put ${name} on the page`}
                        onPointerDown={(event) => drag.press(event, cutout)}
                        onContextMenu={(event) => event.preventDefault()}
                        onClick={(event) => {
                          if (!drag.swallowed(event)) put(cutout);
                        }}
                      >
                        <CutoutArt cutout={cutout} />
                      </button>
                      <button
                        type="button"
                        className="sheet-edit"
                        data-edit={cutout.id}
                        aria-label={`Rename or take out ${name}`}
                        aria-expanded={edited === cutout.id}
                        onClick={() => setEdited(edited === cutout.id ? null : cutout.id)}
                      >
                        <Icon of={icons.details} />
                      </button>
                    </>
                  ),
                };
              })}
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
