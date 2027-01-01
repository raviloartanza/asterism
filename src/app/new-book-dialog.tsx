"use client";

/**
 * What is asked before a new book takes the old one's place (PRD FR-09; DESIGN.md, Voice and
 * Tone): the book by its title, and how much is written in it.
 */
import { Dialog } from "@/ui/dialog";

/** What will be gone, in a sentence that reads with or without a title and any filled page. */
function goodbye(title: string, filled: number) {
  const named = title ? `‘${title}’` : "This book";
  if (!filled) return `${named} is gone for good.`;
  return `${named} and its ${filled} filled ${filled === 1 ? "page" : "pages"} are gone for good.`;
}

export function NewBookDialog({
  open,
  title,
  filled,
  busy,
  onStart,
  onKeep,
}: {
  open: boolean;
  title: string;
  /** Its pages that hold something. */
  filled: number;
  /** The new book is being stored. */
  busy: boolean;
  onStart: () => void;
  onKeep: () => void;
}) {
  return (
    <Dialog
      open={open}
      heading="Start a new book?"
      onClose={onKeep}
      // "Save a file first" will stand between the two, once a book can be saved as a file.
      answers={[
        { label: "Start a new book", variant: "danger", busy, onPress: onStart },
        { label: "Keep this one", autofocus: true, onPress: onKeep },
      ]}
    >
      <p>{goodbye(title, filled)}</p>
    </Dialog>
  );
}
