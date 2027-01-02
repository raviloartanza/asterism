"use client";

/**
 * The catalogue "Photos" (DESIGN.md, Photos and Mounts; Interface Components, Photo
 * catalogue): "Choose photos", then the photos of this book, the newest first, each in its
 * own shape. A press puts one on the page, and so does dragging it there; a finger first
 * holds it, so that the list can still be scrolled.
 */
import { useEffect, useId, useLayoutEffect, useRef, type PointerEvent as Pressed } from "react";
import { Button } from "./button";
import { durationOf } from "./dock";
import { Packed } from "./packed";
import { Icon } from "./icons/icon";
import { photos as photosCut } from "./icons/open";
import { PICTURES } from "./photo-part";
import { EmptyState, ErrorState } from "./states";

export type Kept = { id: string; small: Blob; width: number; height: number };

/** The most a tile is high: a very upright picture stands whole inside it. */
const HIGHEST = 208;
/** How far a pointer goes before a press is a drag, and how long a finger holds to lift. */
const FAR = 8;
const HELD = 350;
/** How far over the finger a lifted photo is held, so that it is seen. */
const ABOVE = 40;
/** The most it leans as it is drawn along, in degrees, and how quickly it does. */
const LEAN = { most: 8, per: 0.35 };

type Drag = {
  photo: Kept;
  pointer: number;
  finger: boolean;
  x: number;
  y: number;
  timer: number;
  ghost: HTMLImageElement | null;
  /** From the picture's middle to where it was taken hold of. */
  grip: { x: number; y: number };
  lean: number;
  last: number;
};

function Picture({ blob }: { blob: Blob }) {
  const img = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const url = URL.createObjectURL(blob);
    img.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  // Its shape is the tile's; what it shows is said by the button.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={img} alt="" draggable={false} decoding="async" />;
}

export function PhotoCatalogue({
  photos,
  reading,
  used,
  trouble,
  touch,
  onChoose,
  onPut,
  onLetGo,
}: {
  /** The newest first; null while they are on their way. */
  photos: readonly Kept[] | null;
  /** One for each picture being read, the one read last first. */
  reading: readonly string[];
  /** Those that lie on a page. */
  used: ReadonlySet<string>;
  /** What is to be said of pictures that could not be read. */
  trouble: string | null;
  touch: boolean;
  onChoose: (files: File[]) => void;
  /** Pressed: it goes on the page from where it is seen. */
  onPut: (photo: Kept) => void;
  /**
   * Let go at a point of the window, as large as `from`; false where no page is, else when it
   * lies there.
   */
  onLetGo: (photo: Kept, point: { x: number; y: number }, from: DOMRect) => false | Promise<unknown>;
}) {
  const chooser = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  /** A drag that ended must not also count as a press. */
  const swallow = useRef(false);
  const unused = useId();
  const choose = () => chooser.current?.click();
  const empty = photos !== null && photos.length === 0 && reading.length === 0;

  /** The drag is over: its picture goes back, or stays until the page has it. */
  const end = (placed: false | Promise<unknown> = false) => {
    const now = drag.current;
    if (!now) return;
    drag.current = null;
    window.clearTimeout(now.timer);
    const { ghost } = now;
    if (!ghost) return;
    const tile = list.current?.querySelector<HTMLElement>(`[data-photo-tile="${now.photo.id}"]`);
    const gone = () => {
      ghost.remove();
      tile?.removeAttribute("data-lifted");
    };
    if (placed) return void placed.then(gone, gone);
    // Back to where it was taken from; under less motion it is simply there again.
    if (!ghost.animate || !tile || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return gone();
    const to = tile.getBoundingClientRect();
    const at = ghost.getBoundingClientRect();
    const back = ghost.animate(
      [{ translate: ghost.style.translate }, { translate: `${parse(ghost.style.translate, 0) + to.x - at.x}px ${parse(ghost.style.translate, 1) + to.y - at.y}px`, rotate: "0deg" }],
      { duration: durationOf("--duration-panel-close"), easing: getComputedStyle(document.documentElement).getPropertyValue("--ease-panel-close").trim() || "ease" },
    );
    void back.finished.then(gone, gone);
  };

  const lift = (now: Drag, x: number, y: number) => {
    window.clearTimeout(now.timer);
    const tile = list.current!.querySelector<HTMLElement>(`[data-photo-tile="${now.photo.id}"]`)!;
    const img = tile.querySelector("img")!;
    const box = img.getBoundingClientRect();
    const ghost = img.cloneNode() as HTMLImageElement;
    ghost.className = "photo-ghost";
    Object.assign(ghost.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
    document.body.append(ghost);
    now.ghost = ghost;
    now.grip = { x: now.x - (box.x + box.width / 2), y: now.y - (box.y + box.height / 2) };
    tile.setAttribute("data-lifted", "");
    follow(now, x, y);
  };

  const follow = (now: Drag, x: number, y: number) => {
    const ghost = now.ghost!;
    const wanted = Math.max(-LEAN.most, Math.min(LEAN.most, (x - now.last) * LEAN.per));
    now.lean += (wanted - now.lean) / 3;
    now.last = x;
    ghost.style.translate = `${x - now.x}px ${y - now.y - (now.finger ? ABOVE : 0)}px`;
    ghost.style.rotate = `${now.lean.toFixed(2)}deg`;
  };

  const press = (event: Pressed, photo: Kept) => {
    if (event.button !== 0 || drag.current) return;
    swallow.current = false;
    const now: Drag = {
      photo,
      pointer: event.pointerId,
      finger: event.pointerType === "touch",
      x: event.clientX,
      y: event.clientY,
      timer: 0,
      ghost: null,
      grip: { x: 0, y: 0 },
      lean: 0,
      last: event.clientX,
    };
    drag.current = now;
    if (now.finger) now.timer = window.setTimeout(() => drag.current === now && lift(now, now.x, now.y), HELD);
  };

  const latest = useRef({ onLetGo, end });
  useLayoutEffect(() => {
    latest.current = { onLetGo, end };
  });

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const now = drag.current;
      if (!now || event.pointerId !== now.pointer) return;
      if (now.ghost) return follow(now, event.clientX, event.clientY);
      if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < FAR) return;
      // A finger that moves before the photo is up is scrolling.
      if (now.finger) return latest.current.end();
      lift(now, event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      const now = drag.current;
      if (!now || event.pointerId !== now.pointer) return;
      if (!now.ghost) return latest.current.end();
      swallow.current = true;
      const from = now.ghost.getBoundingClientRect();
      latest.current.end(latest.current.onLetGo(now.photo, { x: from.x + from.width / 2, y: from.y + from.height / 2 }, from));
    };
    const cancel = () => latest.current.end();
    // A finger that drags a photo must not scroll the list from under it.
    const still = (event: TouchEvent) => void (drag.current?.ghost && event.preventDefault());
    const here = list.current;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    here?.addEventListener("touchmove", still, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      here?.removeEventListener("touchmove", still);
      latest.current.end();
    };
    // The list comes and goes with what it holds.
  }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="catalogue">
      <Button variant="primary" className="px-4" onClick={choose}>
        <Icon cut={photosCut} />
        Choose photos
      </Button>
      <input
        ref={chooser}
        type="file"
        accept={PICTURES}
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onChoose(files);
        }}
      />
      <p className="hint">They stay on this device.</p>
      {trouble && (
        <ErrorState action={{ label: "Choose another", onPress: choose }}>{trouble}</ErrorState>
      )}
      {empty ? (
        <EmptyState>Your photos will be here.</EmptyState>
      ) : (
        <>
          {photos?.some((photo) => !used.has(photo.id)) && (
            <p className="hint">{touch ? "Tap a photo to put it on the page." : "Click a photo, or drag it onto the page."}</p>
          )}
          <Packed
            ref={list}
            className="photo-grid"
            label="Photos of this book"
            most={HIGHEST}
            tiles={[
              ...reading.map((key) => ({
                key,
                ratio: 3 / 4,
                children: <span role="img" aria-label="Reading a photo" className="photo-tile" data-waiting />,
              })),
              ...(photos ?? []).map((photo, index) => ({
                key: photo.id,
                ratio: photo.height / photo.width,
                children: (
                  <button
                    type="button"
                    className="photo-tile"
                    data-photo-tile={photo.id}
                    aria-label={`Put photo ${index + 1} of ${photos!.length} on the page`}
                    aria-describedby={used.has(photo.id) ? undefined : unused}
                    onPointerDown={(event) => press(event, photo)}
                    onContextMenu={(event) => event.preventDefault()}
                    onClick={() => {
                      if (swallow.current) return void (swallow.current = false);
                      onPut(photo);
                    }}
                  >
                    <Picture blob={photo.small} />
                    {!used.has(photo.id) && (
                      <svg className="photo-new" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 2.5 C13 8.2 15.8 11 21.5 12 C15.8 13 13 15.8 12 21.5 C11 15.8 8.2 13 2.5 12 C8.2 11 11 8.2 12 2.5 Z" />
                      </svg>
                    )}
                  </button>
                ),
              })),
            ]}
          />
          <p id={unused} hidden>
            Not on a page yet
          </p>
        </>
      )}
    </div>
  );
}

/** One of the two figures of a `translate`. */
const parse = (value: string, at: 0 | 1) => parseFloat(value.split(" ")[at] ?? "0") || 0;
