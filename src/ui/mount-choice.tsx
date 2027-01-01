"use client";

/**
 * The five mounts (DESIGN.md, Interface Components, Mount): each is a small picture of this
 * very photo in that mount, painted by the code that paints the page.
 */
import { useEffect, useRef } from "react";
import { MOUNTS, type Mount, type Photo } from "@/book/types";
import { paintPhoto } from "@/page/mounts";
import { holdPhotos } from "@/page/photos";
import type { PhotoActions } from "./offers";
import { Chosen } from "./swatches";

export const MOUNT_NAMES: Record<Mount, string> = {
  none: "None",
  border: "White border",
  corners: "Photo corners",
  taped: "Taped",
  torn: "Torn edge",
};

/** A tile's side, and how long the print's longer side is in it, in CSS pixels. */
const TILE = { side: 72, print: 56 };
/** The print each is painted as, in page units, so that its mount is to scale with it. */
const AS = 420;

function Preview({ item, mount, tone }: { item: Photo; mount: Mount; tone: PhotoActions["paper"]["tone"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { photo, crop, width, height, seed } = item;
  useEffect(() => {
    let gone = false;
    const scale = AS / Math.max(width, height);
    const shown: Photo = { ...item, mount, x: 0, y: 0, tilt: 0, width: width * scale, height: height * scale };
    const density = window.devicePixelRatio || 1;
    const pixels = (TILE.print / AS) * density;
    void holdPhotos([shown], pixels).then((held) => {
      const context = !gone && canvas.current?.getContext("2d");
      if (context) {
        const { width, height } = canvas.current!;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, width, height);
        context.setTransform(pixels, 0, 0, pixels, width / 2, height / 2);
        paintPhoto(context, shown, held.of(shown, pixels), tone, pixels);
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
      width={Math.round(TILE.side * density)}
      height={Math.round(TILE.side * density)}
      aria-hidden="true"
      style={{ width: TILE.side, height: TILE.side }}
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
