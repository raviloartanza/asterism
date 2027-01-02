"use client";

/** What a picture or a drawing shows, in the visitor's words, for someone who cannot see it. */
import { useState } from "react";
import { DESCRIPTION } from "@/book/types";

export function DescriptionField({ value, describe }: { value: string; describe: (description: string, hold: object) => void }) {
  /** One step to take back for all that is typed without leaving the field. */
  const [hold, setHold] = useState<object>({});
  return (
    <>
      <label className="description">
        <span>Description</span>
        <textarea
          rows={3}
          maxLength={DESCRIPTION}
          value={value}
          aria-describedby="description-hint"
          onChange={(event) => describe(event.target.value, hold)}
          onBlur={() => setHold({})}
        />
      </label>
      <p id="description-hint" className="hint">
        What does it show? For someone who can&apos;t see it.
      </p>
    </>
  );
}
