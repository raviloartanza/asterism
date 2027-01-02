"use client";

/**
 * The catalogue "Photos" (DESIGN.md, Photos and Mounts; Interface Components, Photo
 * catalogue): "Choose photos", then the photos of this book, the newest first, each in its
 * own shape. A press puts one on the page, and so does dragging it there; a finger first
 * holds it, so that the list can still be scrolled.
 */
import { useId, useLayoutEffect, useRef } from "react";
import { Button } from "./button";
import { Packed } from "./packed";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { PICTURES } from "./photo-part";
import { EmptyState, ErrorState } from "./states";
import { useTileDrag } from "./use-tile-drag";

export type Kept = { id: string; small: Blob; width: number; height: number };

/** The most a tile is high: a very upright picture stands whole inside it. */
const HIGHEST = 208;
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
  const unused = useId();
  const choose = () => chooser.current?.click();
  const empty = photos !== null && photos.length === 0 && reading.length === 0;

  const drag = useTileDrag<Kept>({
    list,
    tile: (id) => `[data-photo-tile="${id}"]`,
    ghost: (picture) => {
      const box = picture.getBoundingClientRect();
      const ghost = picture.cloneNode() as HTMLImageElement;
      ghost.className = "photo-ghost";
      Object.assign(ghost.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
      return ghost;
    },
    onLetGo,
    watch: empty,
  });

  return (
    <div className="catalogue" data-rises>
      <Button variant="primary" className="px-4" onClick={choose}>
        <Icon of={icons.photos} />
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
        <EmptyState icon={icons.photos}>Your photos will be here.</EmptyState>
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
                    onPointerDown={(event) => drag.press(event, photo)}
                    onContextMenu={(event) => event.preventDefault()}
                    onClick={(event) => {
                      if (!drag.swallowed(event)) onPut(photo);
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
