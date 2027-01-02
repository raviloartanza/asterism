"use client";

import * as icons from "@/ui/icons/meanings";
import { Piece } from "@/ui/dock";
import { AwayView } from "./away-view";

/** The page stopped: what is kept is kept, and it is loaded afresh. */
export function ErrorView({ says }: { says: string }) {
  return (
    <AwayView says={says}>
      <Piece id="reload" icon={icons.skyMove} name="Reload" variant="primary" onClick={() => location.reload()} />
    </AwayView>
  );
}
