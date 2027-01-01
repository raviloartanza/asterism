"use client";

/**
 * A question that waits for its answer before anything else (DESIGN.md, Interface Components:
 * Dialog): modal, so that the focus stays inside, left by Escape or a press beside it, and
 * gone as it came. A dialog is its words: a heading, what is said, and the answers.
 */
import { useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Button } from "./button";
import { useLeaving } from "./use-leaving";

export type Answer = {
  label: string;
  onPress: () => void;
  variant?: "plain" | "primary" | "danger";
  /** The one that has the keyboard at the start. */
  autofocus?: boolean;
  /** It is being carried out: nothing else can be answered until it is done. */
  busy?: boolean;
};

type Words = { heading: string; children: ReactNode; answers: readonly Answer[] };

export function Dialog({
  open,
  onClose,
  ...words
}: Words & {
  open: boolean;
  /** It is left unanswered. */
  onClose: () => void;
}) {
  const leaving = useLeaving(open);
  // What it last said stays on it while it leaves.
  const [said, setSaid] = useState<Words>(words);
  if (open && (said.heading !== words.heading || said.children !== words.children || said.answers !== words.answers)) setSaid(words);
  return leaving === null ? null : <Question {...(open ? words : said)} leaving={leaving} onClose={onClose} />;
}

function Question({ heading, children, answers, leaving, onClose }: Words & { leaving: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const busy = answers.some((answer) => answer.busy);
  /** A press that began beside it: one that began inside and ended outside is not one. */
  const beside = useRef(false);
  const leave = () => void (busy || leaving || onClose());

  // Closed while it is still in the page, which is what gives the keyboard back to where it was.
  useLayoutEffect(() => {
    if (leaving) return;
    const made = dialog.current!;
    made.showModal();
    made.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => made.close();
  }, [leaving]);

  const outside = (event: MouseEvent) => {
    if (event.target !== dialog.current) return false;
    const { left, right, top, bottom } = dialog.current.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
  };

  return (
    <dialog
      ref={dialog}
      className="dialog plate"
      role="alertdialog"
      aria-labelledby={`${id}-heading`}
      aria-describedby={`${id}-said`}
      aria-hidden={leaving || undefined}
      data-leaving={leaving || undefined}
      inert={leaving}
      onPointerDown={(event) => void (beside.current = outside(event))}
      onClick={(event) => void (beside.current && outside(event) && leave())}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
    >
      <h2 id={`${id}-heading`}>{heading}</h2>
      <div id={`${id}-said`}>{children}</div>
      <div className="dialog-actions">
        {answers.map(({ label, onPress, variant, autofocus, busy: carried }) => (
          <Button
            key={label}
            className="px-4"
            variant={variant}
            data-autofocus={autofocus || undefined}
            busy={carried}
            disabled={busy && !carried}
            onClick={onPress}
          >
            {label}
          </Button>
        ))}
      </div>
    </dialog>
  );
}
