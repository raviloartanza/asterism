"use client";

/**
 * What goes with the unopened cover (DESIGN.md, Layout and Voice): a line of what to do, which
 * gives its place to "Open the book" from the third star, and beside it the offer to draw a
 * figure, which gives its place to "Take back" once a star is joined by hand.
 */
import type { Ref } from "react";
import { FIGURE_MIN } from "@/book/constellation";
import { UNJOINED, type Joining } from "@/cover/joining";
import { Button } from "@/ui/button";

const LINES = ["Join the stars to open it.", "Two more stars.", "One more star."];

export function JoiningControls({
  joining,
  hidden,
  openRef,
  onOpen,
  onTake,
  onDraw,
}: {
  joining: Joining;
  /** The cover has its gold: there is nothing left to join. */
  hidden: boolean;
  openRef: Ref<HTMLButtonElement>;
  onOpen: () => void;
  onTake: () => void;
  onDraw: () => void;
}) {
  const count = joining.joined.length;
  // While a figure is drawn for the visitor nothing is asked of them.
  const asked = joining.drawn && !joining.hand ? 0 : count;
  return (
    <div
      className="joining"
      hidden={hidden}
      data-started={count > 0 || joining.drawn || undefined}
      data-keep-clear
    >
      <span className="joining-place">
        {count >= FIGURE_MIN ? (
          <Button ref={openRef} variant="primary" className="joining-open px-6" onClick={onOpen}>
            Open the book
          </Button>
        ) : (
          <p className="joining-line">{LINES[asked]}</p>
        )}
      </span>
      {/* One button through all its names, so that the keyboard stays on it. */}
      <Button className="joining-action px-4" onClick={joining.hand ? onTake : onDraw}>
        {joining.hand ? "Take back" : joining.drawn ? "Draw another" : "Draw one for me"}
      </Button>
      <p className="sr-only" role="status">
        {joining === UNJOINED ? "" : `${count || "No"} ${count > 1 ? "stars" : "star"} joined.`}
      </p>
    </div>
  );
}
