"use client";

/**
 * A photo on the flat page: the very picture drawPage lays down, on a canvas of its own at the
 * screen's density, painted anew only when what it shows changes. The canvas reaches past the
 * item's box as far as its shadow and its tape do.
 */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Paper, Photo } from "@/book/types";
import { marginOf } from "./item-box";
import { bleedOf, paintPhoto } from "./mounts";
import { holdPhotos, peekPhotos, type Held } from "./photos";

export function Print({
  item,
  tone,
  density,
  onReturned,
}: {
  item: Photo;
  tone: Paper["tone"];
  density: number;
  /** Given while its mount is coming back after a crop: it fades in, and then says so. */
  onReturned?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef("");
  const bleed = bleedOf(item);
  const out = marginOf(item) + bleed;
  const size = { width: Math.ceil((item.width + out * 2) * density), height: Math.ceil((item.height + out * 2) * density) };
  const { photo, crop, mount, seed, width, height } = item;
  const look = JSON.stringify([photo, crop, mount, seed, width, height, tone, density]);

  useLayoutEffect(() => {
    if (painted.current === look) return;
    const draw = (held: Held) => {
      const context = canvas.current?.getContext("2d");
      if (context) {
        context.setTransform(density, 0, 0, density, size.width / 2, size.height / 2);
        context.clearRect(-size.width, -size.height, size.width * 2, size.height * 2);
        paintPhoto(context, item, held.of(item, density), tone, density);
        canvas.current!.dataset.drawn = "";
        // One painted without its picture is tried again at the next chance.
        if (!held.missing) painted.current = look;
      }
      held.release();
    };
    const now = peekPhotos([item], density);
    if (now) return draw(now);
    let gone = false;
    void holdPhotos([item], density).then((held) => (gone ? held.release() : draw(held)));
    return () => {
      gone = true;
    };
  });

  return (
    <canvas
      ref={canvas}
      width={size.width}
      height={size.height}
      aria-hidden="true"
      className="page-print"
      data-returning={onReturned ? true : undefined}
      onAnimationEnd={onReturned}
      // Its middle is the item's, whatever a pixel more or less the canvas has.
      style={
        {
          left: item.width / 2 + marginOf(item) - size.width / density / 2,
          top: item.height / 2 + marginOf(item) - size.height / density / 2,
          width: size.width / density,
          height: size.height / density,
        } as CSSProperties
      }
    />
  );
}
