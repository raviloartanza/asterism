"use client";

/**
 * The book's title, written where it is (DESIGN.md, Layout and Spacing): below the closed book
 * and above the open one. It is never asked for (PRD FR-08).
 */
import { useState } from "react";
import { TITLE_MAX } from "@/book/title";

export function TitleField({
  title,
  disabled,
  onRename,
  onDone,
}: {
  /** The title as the book holds it. */
  title: string;
  disabled?: boolean;
  /** Every change, as typed. */
  onRename: (title: string) => void;
  /** The field is left. */
  onDone: () => void;
}) {
  /** What is in the field while it is being written; the book holds it tidied. */
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      type="text"
      className="title-field"
      data-keep-clear
      aria-label="Title"
      placeholder="Give it a title"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={TITLE_MAX}
      disabled={disabled}
      value={typed ?? title}
      onFocus={() => setTyped(title)}
      onChange={(event) => {
        setTyped(event.target.value);
        onRename(event.target.value);
      }}
      onBlur={() => {
        setTyped(null);
        onDone();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}
