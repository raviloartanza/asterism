"use client";

/**
 * The small bar of a selected item (DESIGN.md, Selection frame; PRD FR-19): its order among
 * the others, a copy, and its removal. It serves any item.
 */
import { Button } from "./button";
import { Icon } from "./icons/icon";
import { bringForward, duplicate, remove, sendBack } from "./icons/open";

export function ItemBar({
  at,
  first,
  last,
  onForward,
  onBack,
  onDuplicate,
  onRemove,
}: {
  /** Where its middle and its top are, in CSS pixels of the view. */
  at: { x: number; y: number };
  /** It lies under every other item, or over every other. */
  first: boolean;
  last: boolean;
  onForward: () => void;
  onBack: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const actions = [
    { name: "Bring forward", cut: bringForward, press: onForward, off: last },
    { name: "Send back", cut: sendBack, press: onBack, off: first },
    { name: "Duplicate", cut: duplicate, press: onDuplicate, off: false },
    { name: "Remove", cut: remove, press: onRemove, off: false },
  ];
  return (
    <div role="group" aria-label="Selected item" data-chrome data-controls className="item-bar plate" style={{ left: at.x, top: at.y }}>
      {actions.map(({ name, cut, press, off }) => (
        <Button
          key={name}
          aria-label={name}
          data-tip={name}
          variant="quiet"
          className="size-11"
          disabled={off}
          // The item keeps the focus, and with it its selection.
          onPointerDown={(event) => event.preventDefault()}
          onClick={press}
        >
          <Icon cut={cut} />
        </Button>
      ))}
    </div>
  );
}
