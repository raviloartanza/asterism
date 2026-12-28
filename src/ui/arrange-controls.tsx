"use client";

import type { Step } from "@/page/use-editing";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import { moveDown, moveLeft, moveRight, moveUp, narrower, tiltLeft, tiltRight, wider } from "./icons/open";

const STEPS = [
  { step: "left", name: "Move left", cut: moveLeft },
  { step: "up", name: "Move up", cut: moveUp },
  { step: "down", name: "Move down", cut: moveDown },
  { step: "right", name: "Move right", cut: moveRight },
  { step: "narrower", name: "Narrower", cut: narrower },
  { step: "wider", name: "Wider", cut: wider },
  { step: "tilt-left", name: "Tilt left", cut: tiltLeft },
  { step: "tilt-right", name: "Tilt right", cut: tiltRight },
] as const;

/**
 * A selected text box is moved, resized, and tilted by single presses, for a hand that
 * cannot drag (WCAG 2.2, 2.5.7). It takes the place of the page buttons while a box is
 * selected.
 */
export function ArrangeControls({ onStep }: { onStep: (step: Step) => void }) {
  return (
    <div
      data-controls
      data-chrome
      role="group"
      aria-label="Arrange the text box"
      className="arrange-controls"
    >
      {STEPS.map(({ step, name, cut }) => (
        <Button
          key={step}
          variant="quiet"
          aria-label={name}
          data-piece={step}
          data-tip={name}
          className="size-11"
          // The box keeps the focus, and with it its selection.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onStep(step)}
        >
          <Icon cut={cut} />
        </Button>
      ))}
    </div>
  );
}
