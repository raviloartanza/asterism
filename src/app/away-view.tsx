"use client";

/**
 * A view in place of the page (DESIGN.md, Views in place of the book): the sky and the closed
 * book stay, the sentence stands under the book, and the way on is in the dock. The book is its
 * picture alone, so that nothing here depends on what may just have failed.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import { FIELD_STYLE } from "@/sky/fields";
import { SkyPlate } from "@/sky/plate";
import { createSky } from "@/sky/sky";
import { Dock } from "@/ui/dock";
import { MEASURE, ReportPiece, SkyName } from "./stand";

const { width, height, frame } = CLOSED_BOOK;
/** Where the book's picture stands out of its cover. */
const FRAME = {
  "--frame-left": frame.left / width,
  "--frame-right": frame.right / width,
  "--frame-top": frame.top / height,
  "--frame-bottom": frame.bottom / height,
} as CSSProperties;

export function AwayView({ says, children }: { says: string; children: ReactNode }) {
  const sky = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const alive = createSky(sky.current!);
      return () => alive.dispose();
    } catch {
      // The sky may be what failed: its still picture stays.
    }
  }, []);
  return (
    <>
      <main className="closed-stage" data-view="away" style={MEASURE}>
        <div ref={sky} className="sky" style={FIELD_STYLE} aria-hidden="true">
          <SkyPlate />
        </div>
        <SkyName />
        <span className="closed-book" style={FRAME} aria-hidden="true">
          <span className="closed-book-frame" />
        </span>
        <div className="joining" data-away data-keep-clear>
          <p className="joining-line" role="alert">
            {says}
          </p>
        </div>
      </main>
      <Dock state="away">
        {children}
        <ReportPiece />
      </Dock>
    </>
  );
}
