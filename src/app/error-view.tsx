"use client";

import { Piece } from "@/ui/dock";
import { skyMove } from "@/ui/icons/closed";
import { AwayView } from "./away-view";

/** The page stopped: what is kept is kept, and it is loaded afresh. */
export function ErrorView() {
  return (
    <AwayView says="This page stopped working. Nothing was deleted.">
      <Piece id="reload" cut={skyMove} name="Reload" variant="primary" onClick={() => location.reload()} />
    </AwayView>
  );
}
