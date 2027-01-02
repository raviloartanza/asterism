"use client";

import { Icon } from "@/ui/icons/icon";
import * as icons from "@/ui/icons/meanings";
import { AwayView } from "./away-view";

/** An address that has no page: the way on is back to the book. */
export function NotFoundView({ says }: { says: string }) {
  return (
    <AwayView says={says}>
      {/* Loaded afresh on purpose: a link of the router would weigh on the view. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="piece" data-piece="back" data-variant="primary" aria-label="Back to your book">
        <Icon of={icons.openBook} size={20} />
        <span className="piece-name">Back to your book</span>
      </a>
    </AwayView>
  );
}
