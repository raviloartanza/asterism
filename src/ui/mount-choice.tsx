"use client";

/**
 * The five mounts (DESIGN.md, Interface Components, Mount): each shows the upper left part of
 * this very photo in that mount, painted by the code that paints the page.
 */
import { useEffect, useRef } from "react";
import { MOUNTS, type Mount, type Photo } from "@/book/types";
import { paintPhoto } from "@/page/mounts";
import { holdPhotos } from "@/page/photos";
import { nearView } from "./mount-view";
import type { PhotoActions } from "./offers";
import { Chosen } from "./swatches";

export const MOUNT_NAMES: Record<Mount, string> = {
  none: "None",
  border: "White border",
  corners: "Photo corners",
  taped: "Taped",
  torn: "Torn edge",
};

/** A piece's side in CSS pixels, at its widest: its canvas has the pixels for that. */
const TILE = 72;

function Preview({ item, mount, tone }: { item: Photo; mount: Mount; tone: PhotoActions["paper"]["tone"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { photo, crop, width, height, seed } = item;
  useEffect(() => {
    let gone = false;
    const density = window.devicePixelRatio || 1;
    const { print, scale, dx, dy } = nearView({ width, height }, TILE * density);
    const shown: Photo = { ...item, mount, x: 0, y: 0, tilt: 0, ...print };
    void holdPhotos([shown], scale).then((held) => {
      const context = !gone && canvas.current?.getContext("2d");
      if (context) {
        const { width, height } = canvas.current!;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, width, height);
        context.setTransform(scale, 0, 0, scale, dx, dy);
        paintPhoto(context, shown, held.of(shown, scale), tone, scale);
        canvas.current!.dataset.drawn = "";
      }
      held.release();
    });
    return () => {
      gone = true;
    };
    // What the picture shows, not every change of the item.
  }, [photo, crop.x, crop.y, crop.width, crop.height, width, height, seed, mount, tone]); // eslint-disable-line react-hooks/exhaustive-deps
  const density = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  return (
    <canvas
      ref={canvas}
      width={Math.round(TILE * density)}
      height={Math.round(TILE * density)}
      aria-hidden="true"
      style={{ width: TILE, height: TILE }}
    />
  );
}

export function MountChoice({ actions }: { actions: PhotoActions }) {
  const { item, paper, mount } = actions;
  return (
    <div role="group" aria-label="Mount" className="mounts">
      {MOUNTS.map((one) => (
        <button
          key={one}
          type="button"
          aria-label={MOUNT_NAMES[one]}
          data-tip={MOUNT_NAMES[one]}
          aria-pressed={item.mount === one}
          className="mount-tile"
          // The page it lies on, so that the mount is seen as it will be.
          style={{ background: `var(--color-paper-${paper.tone})` }}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => mount(one)}
        >
          <Preview item={item} mount={one} tone={paper.tone} />
          {item.mount === one && <Chosen />}
        </button>
      ))}
    </div>
  );
}
