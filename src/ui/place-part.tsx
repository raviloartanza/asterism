"use client";

/**
 * *Place*, the part every item has in the properties panel (DESIGN.md, Layout): its size and
 * tilt as figures, its movements, its order, a copy, and its removal, every one by a press,
 * so that nothing needs a drag (WCAG 2.2, 2.5.7).
 */
import type { ReactNode } from "react";
import { Button } from "./button";
import { FigureField } from "./figure-field";
import type { Cut } from "./icons/burin.mts";
import { Icon } from "./icons/icon";
import {
  add,
  bringForward,
  duplicate,
  minus,
  moveDown,
  moveLeft,
  moveRight,
  moveUp,
  narrower,
  remove,
  sendBack,
  tiltLeft,
  tiltRight,
  wider,
} from "./icons/open";
import type { ItemActions } from "./offers";
import { useHold, type Held } from "./use-hold";

/** A step of a size or a place, in page units; Alt takes the fine one. */
const STEP = 8;

/** A button that steps, again and again while it is held. */
function Stepper({ name, cut, off, step }: { name: string; cut: Cut; off?: boolean; step: Held }) {
  return (
    <Button aria-label={name} data-tip={name} className="size-11" disabled={off} {...useHold(step)}>
      <Icon cut={cut} />
    </Button>
  );
}

/** One button of the part: the press keeps the writing where it is. */
function Act({ name, cut, off = false, press }: { name: string; cut: Cut; off?: boolean; press: () => void }) {
  return (
    <Button
      aria-label={name}
      data-tip={name}
      className="size-11"
      disabled={off}
      // What is being written keeps the keyboard.
      onPointerDown={(event) => event.preventDefault()}
      onClick={press}
    >
      <Icon cut={cut} />
    </Button>
  );
}

/** A row of the part, named at its left. */
function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="place-row">
      <span aria-hidden="true" className="place-name">
        {name}
      </span>
      {children}
    </div>
  );
}

export function PlacePart({ actions }: { actions: ItemActions }) {
  const { item, step, order, size, set } = actions;
  const move = (way: "left" | "right" | "up" | "down" | "narrower" | "wider"): Held => (hold, fine) =>
    step(way, { fine, hold });
  const tilt = (way: "tilt-left" | "tilt-right"): Held => (hold, fine, held) => step(way, { fine, held, hold });
  return (
    <section aria-labelledby="part-place" className="panel-part">
      <h3 id="part-place">Place</h3>
      <Row name="Size">
        <Stepper name="Smaller" cut={minus} step={(hold, fine) => size(fine ? -1 : -STEP, hold)} />
        <FigureField name="Size" value={item.size} take={(figure) => set({ size: figure })} />
        <Stepper name="Larger" cut={add} step={(hold, fine) => size(fine ? 1 : STEP, hold)} />
      </Row>
      <Row name="Tilt">
        <Stepper name="Tilt left" cut={tiltLeft} step={tilt("tilt-left")} />
        <FigureField name="Tilt" value={item.tilt} unit="°" take={(figure) => set({ tilt: figure })} />
        <Stepper name="Tilt right" cut={tiltRight} step={tilt("tilt-right")} />
      </Row>
      <Row name="Move">
        <Stepper name="Move left" cut={moveLeft} step={move("left")} />
        <Stepper name="Move up" cut={moveUp} step={move("up")} />
        <Stepper name="Move down" cut={moveDown} step={move("down")} />
        <Stepper name="Move right" cut={moveRight} step={move("right")} />
      </Row>
      <Row name="Width">
        <Stepper name="Narrower" cut={narrower} step={move("narrower")} />
        <Stepper name="Wider" cut={wider} step={move("wider")} />
      </Row>
      <Row name="Order">
        <Act name="Bring forward" cut={bringForward} off={actions.last} press={() => order(1)} />
        <Act name="Send back" cut={sendBack} off={actions.first} press={() => order(-1)} />
      </Row>
      <div className="place-row place-last">
        <Button
          className="px-3"
          onPointerDown={(event) => event.preventDefault()}
          onClick={actions.duplicate}
        >
          <Icon cut={duplicate} />
          Duplicate
        </Button>
        <Button className="px-3" onPointerDown={(event) => event.preventDefault()} onClick={actions.remove}>
          <Icon cut={remove} />
          Remove
        </Button>
      </div>
    </section>
  );
}
