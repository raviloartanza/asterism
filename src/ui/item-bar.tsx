"use client";

/**
 * The small bar of a selected item (DESIGN.md, Selection frame; PRD FR-19): its order among
 * the others, a copy, and its removal. It serves any item.
 */
import BringToFront from "lucide-react/icons/bring-to-front";
import Copy from "lucide-react/icons/copy";
import SendToBack from "lucide-react/icons/send-to-back";
import Trash from "lucide-react/icons/trash-2";
import { Button } from "./button";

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
    { name: "Bring forward", Icon: BringToFront, press: onForward, off: last },
    { name: "Send back", Icon: SendToBack, press: onBack, off: first },
    { name: "Duplicate", Icon: Copy, press: onDuplicate, off: false },
    { name: "Remove", Icon: Trash, press: onRemove, off: false },
  ];
  return (
    <div role="group" aria-label="Selected item" data-chrome data-controls className="item-bar plate" style={{ left: at.x, top: at.y }}>
      {actions.map(({ name, Icon, press, off }) => (
        <Button
          key={name}
          aria-label={name}
          title={name}
          variant="quiet"
          className="size-11"
          disabled={off}
          // The item keeps the focus, and with it its selection.
          onPointerDown={(event) => event.preventDefault()}
          onClick={press}
        >
          <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
