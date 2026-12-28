"use client";

/**
 * What goes with the unopened cover (DESIGN.md, Layout and Voice): below the book a line of
 * what to do, and in the dock the offer to draw a figure, which gives its place to "Take back"
 * once a star is joined by hand, and from the third star "Open the book".
 */
import { useState, type Ref } from "react";
import { FIGURE_MIN } from "@/book/constellation";
import { UNJOINED, type Joining } from "@/cover/joining";
import { Piece } from "@/ui/dock";
import { drawAnother, drawStars, openBook, takeBack } from "@/ui/icons/closed";

const LINES = ["Join the stars to open it.", "Two more stars.", "One more star."];

export function JoiningLine({
  joining,
  hidden,
}: {
  joining: Joining;
  /** The cover has its gold: there is nothing left to join. */
  hidden: boolean;
}) {
  const count = joining.joined.length;
  // While a figure is drawn for the visitor nothing is asked of them.
  const asked = joining.drawn && !joining.hand ? 0 : count;
  return (
    <div className="joining" hidden={hidden} data-keep-clear>
      {/* From the third star the dock offers what is to be done; the line's place stays. */}
      {count < FIGURE_MIN && <p className="joining-line">{LINES[asked]}</p>}
      <p className="sr-only" role="status">
        {joining === UNJOINED ? "" : `${count || "No"} ${count > 1 ? "stars" : "star"} joined.`}
      </p>
    </div>
  );
}

export function JoiningPieces({
  joining,
  openRef,
  onOpen,
  onTake,
  onDraw,
}: {
  joining: Joining;
  openRef: Ref<HTMLButtonElement>;
  onOpen: () => void;
  onTake: () => void;
  onDraw: () => void;
}) {
  const count = joining.joined.length;
  // Once offered it stays while stars are joined, so that the dock does not move under a
  // pointer that takes back or draws again: below the third star it waits, disabled.
  const [was, setWas] = useState(false);
  const offered = count >= FIGURE_MIN || (was && (count > 0 || joining.drawn));
  if (was !== offered) setWas(offered);
  const action = joining.hand ? "Take back" : joining.drawn ? "Draw another" : "Draw one for me";
  return (
    <>
      {/* One button through all its names, so that the keyboard stays on it. */}
      <Piece
        id="figure"
        className="joining-action"
        cut={joining.hand ? takeBack : joining.drawn ? drawAnother : drawStars}
        name={action}
        onClick={joining.hand ? onTake : onDraw}
      />
      {offered && (
        <Piece
          id="open"
          ref={openRef}
          className="joining-open"
          variant="primary"
          cut={openBook}
          name="Open the book"
          disabled={count < FIGURE_MIN}
          onClick={onOpen}
        />
      )}
    </>
  );
}
