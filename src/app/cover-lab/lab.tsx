"use client";

/** The closed book at the asked width of its frame, `?w=`, on nothing. */
import { useEffect, useRef } from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import { drawGold } from "@/cover/gold";
import { createScene } from "@/scene";

const { width, height, frame } = CLOSED_BOOK;
const ACROSS = width + frame.left + frame.right;
const DOWN = height + frame.top + frame.bottom;
/** The frame's height for its width. */
const RATIO = DOWN / ACROSS;
/** Where the front board ends and the clasp lies, as shares of the frame (scripts/seep.mts). */
const GEOMETRY = JSON.stringify({
  left: frame.left / ACROSS,
  right: (frame.left + width) / ACROSS,
  top: frame.top / DOWN,
  bottom: (frame.top + height) / DOWN,
  clasp: {
    left: (frame.left + width - CLOSED_BOOK.clasp.reach - 20) / ACROSS,
    top: (frame.top + CLOSED_BOOK.clasp.y - CLOSED_BOOK.clasp.width) / DOWN,
    bottom: (frame.top + CLOSED_BOOK.clasp.y + CLOSED_BOOK.clasp.width) / DOWN,
  },
});

export function CoverLab() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current!;
    const across = Number(new URLSearchParams(window.location.search).get("w") ?? 720);
    Object.assign(element.style, { width: `${across}px`, height: `${Math.round(across * RATIO)}px` });
    // The stars pressed blind, and no gold: no title is set, so no typeface is asked for.
    const sheet = document.createElement("canvas");
    drawGold(sheet, null, "", "serif", 1);
    void createScene(() => {}).then(async (scene) => {
      scene.dress(sheet);
      await scene.stand(element);
      element.dataset.drawn = "";
    });
  }, []);

  return (
    <>
      {/* Nothing behind the book: the picture keeps what is see-through. */}
      <style>{`html, body { background: none !important; }`}</style>
      <div ref={host} data-frame data-geometry={GEOMETRY} className="relative" />
    </>
  );
}
