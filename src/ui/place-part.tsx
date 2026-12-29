"use client";

/**
 * *Place*, the part every item has in the properties panel (DESIGN.md, Layout): its order, a
 * copy, and its removal, and every movement by a press, so that nothing needs a drag
 * (WCAG 2.2, 2.5.7).
 */
import type { Cut } from "./icons/burin.mts";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import {
  bringForward,
  duplicate,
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

export function PlacePart({ actions }: { actions: ItemActions }) {
  const { step, order } = actions;
  return (
    <section aria-labelledby="part-place" className="panel-part">
      <h3 id="part-place">Place</h3>
      <div className="place-row">
        <Act name="Move left" cut={moveLeft} press={() => step("left")} />
        <Act name="Move up" cut={moveUp} press={() => step("up")} />
        <Act name="Move down" cut={moveDown} press={() => step("down")} />
        <Act name="Move right" cut={moveRight} press={() => step("right")} />
      </div>
      <div className="place-row">
        <Act name="Narrower" cut={narrower} press={() => step("narrower")} />
        <Act name="Wider" cut={wider} press={() => step("wider")} />
        <Act name="Tilt left" cut={tiltLeft} press={() => step("tilt-left")} />
        <Act name="Tilt right" cut={tiltRight} press={() => step("tilt-right")} />
      </div>
      <div className="place-row">
        <Act name="Bring forward" cut={bringForward} off={actions.last} press={() => order(1)} />
        <Act name="Send back" cut={sendBack} off={actions.first} press={() => order(-1)} />
        <Act name="Duplicate" cut={duplicate} press={actions.duplicate} />
        <Act name="Remove" cut={remove} press={actions.remove} />
      </div>
    </section>
  );
}
