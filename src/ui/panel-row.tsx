/** What the named parts of the properties panel are built of. */
import type { ReactNode } from "react";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import type { Meaning } from "./icons/editor-meanings";
import { useHold, type Held } from "./use-hold";

/** A button that steps, again and again while it is held. */
export function Stepper({ name, icon, off, step }: { name: string; icon: Meaning; off?: boolean; step: Held }) {
  return (
    <Button aria-label={name} data-tip={name} disabled={off} {...useHold(step)}>
      <Icon of={icon} />
    </Button>
  );
}

/** One button of a part: the press keeps the writing where it is. */
export function Act({
  name,
  icon,
  off = false,
  pressed,
  press,
}: {
  name: string;
  icon: Meaning;
  off?: boolean;
  /** Given where it is a setting that is on or off. */
  pressed?: boolean;
  press: () => void;
}) {
  return (
    <Button
      aria-label={name}
      data-tip={name}
      aria-pressed={pressed}
      disabled={off}
      // What is being written keeps the keyboard.
      onPointerDown={(event) => event.preventDefault()}
      onClick={press}
    >
      <Icon of={icon} />
    </Button>
  );
}

/** A row of a part, named at its left, its controls on one track to the right edge. */
export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="place-row">
      <span aria-hidden="true" className="place-name">
        {name}
      </span>
      <div className="segments">{children}</div>
    </div>
  );
}

/**
 * A named part, its name over what it holds. One that would be named as its panel is (the
 * part *Photo* of a photo) is not: the name at the panel's head says it already.
 */
export function Part({ id, name, children }: { id: string; name?: string; children: ReactNode }) {
  if (!name) return <div className={`panel-part part-${id}`}>{children}</div>;
  return (
    <section aria-labelledby={`part-${id}`} className={`panel-part part-${id}`}>
      <h3 id={`part-${id}`}>{name}</h3>
      {children}
    </section>
  );
}
