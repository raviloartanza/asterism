"use client";

import ArrowDown from "lucide-react/icons/arrow-down";
import ArrowLeft from "lucide-react/icons/arrow-left";
import ArrowRight from "lucide-react/icons/arrow-right";
import ArrowUp from "lucide-react/icons/arrow-up";
import FoldHorizontal from "lucide-react/icons/fold-horizontal";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import RotateCw from "lucide-react/icons/rotate-cw";
import UnfoldHorizontal from "lucide-react/icons/unfold-horizontal";
import type { Step } from "@/page/use-editing";
import { Button } from "./button";

const STEPS = [
  { step: "left", name: "Move left", Icon: ArrowLeft },
  { step: "up", name: "Move up", Icon: ArrowUp },
  { step: "down", name: "Move down", Icon: ArrowDown },
  { step: "right", name: "Move right", Icon: ArrowRight },
  { step: "narrower", name: "Narrower", Icon: FoldHorizontal },
  { step: "wider", name: "Wider", Icon: UnfoldHorizontal },
  { step: "tilt-left", name: "Tilt left", Icon: RotateCcw },
  { step: "tilt-right", name: "Tilt right", Icon: RotateCw },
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
      className="absolute inset-x-0 bottom-3 z-10 flex flex-wrap items-center justify-center gap-0.5 px-1"
    >
      {STEPS.map(({ step, name, Icon }) => (
        <Button
          key={step}
          aria-label={name}
          title={name}
          className="size-11"
          // The box keeps the focus, and with it its selection.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onStep(step)}
        >
          <Icon size={22} strokeWidth={2.25} aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
