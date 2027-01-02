"use client";

/**
 * What goes with the unopened cover (DESIGN.md, Layout and Voice): below the book a line of
 * what to do, and in the dock "Take back" from the first star joined, and before it, from the
 * third, "Open". With no star joined the dock holds nothing of joining.
 */
import * as icons from "@/ui/icons/meanings";
import { type Ref } from "react";
import { FIGURE_MIN } from "@/book/constellation";
import { UNJOINED, type Joining } from "@/cover/joining";
import { Piece } from "@/ui/dock";

const LINES = ["Join the stars to open it.", "Two more stars.", "One more star."];

export function JoiningLine({
  joining,
  hidden,
  away,
}: {
  joining: Joining;
  /** The cover has its gold: there is nothing left to join. */
  hidden: boolean;
  /** Why the book cannot be had here, said where the line stands. */
  away?: string;
}) {
  const count = joining.joined.length;
  return (
    <div className="joining" hidden={!away && hidden} data-away={away ? true : undefined} data-keep-clear>
      {away && (
        <p className="joining-line" role="alert">
          {away}
        </p>
      )}
      {/* From the third star the dock offers what is to be done; the line's place stays. */}
      {!away && count < FIGURE_MIN && <p className="joining-line">{LINES[count]}</p>}
      <p className="sr-only" role="status">
        {joining === UNJOINED ? "" : `${count || "No"} ${count > 1 ? "stars" : "star"} joined.`}
      </p>
    </div>
  );
}

/** The engraved line that parts what is done with the book from the rest of the dock. */
export const Groove = () => <span className="groove" data-piece="groove" aria-hidden="true" />;

/** The dock's "Open", said as the closed book says itself (DESIGN.md, Accessibility). */
export function OpenPiece({ describedBy, ref, onClick }: { describedBy?: string; ref?: Ref<HTMLButtonElement>; onClick: () => void }) {
  return (
    <Piece
      id="open"
      ref={ref}
      variant="primary"
      icon={icons.openBook}
      name="Open"
      aria-label="Open the book"
      aria-describedby={describedBy}
      onClick={onClick}
    />
  );
}

export function JoiningPieces({
  joining,
  openRef,
  onOpen,
  onTake,
}: {
  joining: Joining;
  openRef: Ref<HTMLButtonElement>;
  onOpen: () => void;
  onTake: () => void;
}) {
  const count = joining.joined.length;
  if (!count) return null;
  return (
    <>
      {count >= FIGURE_MIN && <OpenPiece ref={openRef} onClick={onOpen} />}
      <Piece id="take-back" icon={icons.takeBack} name="Take back" onClick={onTake} />
      <Groove />
    </>
  );
}
