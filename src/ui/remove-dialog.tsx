"use client";

/**
 * Before a book is removed for good (PRD FR-09; DESIGN.md, Dialog and Voice and Tone): its
 * title and its pages named, keeping it the way out by Escape and the one that has the focus.
 */
import { useEffect, useId, useRef } from "react";
import { Button } from "./button";

export function RemoveDialog({
  title,
  pages,
  onRemove,
  onKeep,
}: {
  title: string;
  pages: number;
  onRemove: () => void;
  onKeep: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current!;
    // Modal: the focus stays inside and Escape closes it.
    if (!element.open) element.showModal?.();
  }, []);

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby={`${id}asked`} aria-describedby={`${id}then`} onClose={onKeep}>
      <p id={`${id}asked`} className="dialog-asked">{`Remove '${title}' for good?`}</p>
      <p id={`${id}then`} className="dialog-then">
        {pages === 1 ? "Its 1 page goes with it." : `Its ${pages} pages go with it.`}
      </p>
      <div className="dialog-acts">
        <Button autoFocus className="h-12 px-5" onClick={() => dialog.current?.close()}>
          Keep it
        </Button>
        <Button
          variant="danger"
          className="h-12 px-5"
          onClick={() => {
            // Closed by itself first, the focus goes back where it was, should the book stay.
            dialog.current?.close();
            onRemove();
          }}
        >
          Remove
        </Button>
      </div>
    </dialog>
  );
}
