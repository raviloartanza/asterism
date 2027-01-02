"use client";

/**
 * A photo or a sticker on the flat page: the very picture drawPage lays down, on a canvas of
 * its own at the screen's density, painted anew only when what it shows changes. The canvas
 * reaches past the item's box as far as its shadow and its tape do.
 */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Paper, Photo, Sticker } from "@/book/types";
import { EDGE_SHADOW } from "@/stickers/edge";
import { shapeFor } from "./cutouts";
import { marginOf } from "./item-box";
import { bleedOf, paintPhoto } from "./mounts";
import { holdPhotos, peekPhotos, type Held } from "./photos";
import { paintSticker } from "./sticker";

const lookOf = (item: Photo | Sticker) =>
  item.kind === "photo"
    ? [item.photo, item.crop, item.mount, item.seed, item.width, item.height]
    : [item.cutout, item.width, item.height];

export function Print({
  item,
  tone,
  density,
  onReturned,
}: {
  item: Photo | Sticker;
  tone: Paper["tone"];
  density: number;
  /** Given while its mount is coming back after a crop: it fades in, and then says so. */
  onReturned?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef("");
  const out = marginOf(item) + (item.kind === "photo" ? bleedOf(item) : EDGE_SHADOW);
  const size = { width: Math.ceil((item.width + out * 2) * density), height: Math.ceil((item.height + out * 2) * density) };
  const look = JSON.stringify([...lookOf(item), tone, density]);

  useLayoutEffect(() => {
    if (painted.current === look) return;
    const draw = (held: Held) => {
      const context = canvas.current?.getContext("2d");
      if (context) {
        context.setTransform(density, 0, 0, density, size.width / 2, size.height / 2);
        context.clearRect(-size.width, -size.height, size.width * 2, size.height * 2);
        if (item.kind === "photo") paintPhoto(context, item, held.of(item, density), tone, density);
        else paintSticker(context, item, held.of(item, density), density);
        canvas.current!.dataset.drawn = "";
        // One painted without its picture is tried again at the next chance.
        if (!held.missing && (item.kind === "photo" || shapeFor(item.cutout))) painted.current = look;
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
