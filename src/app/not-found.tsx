import { Icon } from "@/ui/icons/icon";
import { openBook } from "@/ui/icons/closed";
import { AwayView } from "./away-view";

export default function NotFound() {
  return (
    <AwayView says="There's no page here.">
      {/* Loaded afresh on purpose: a link of the router would weigh on every first load. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="piece" data-piece="back" data-variant="primary" aria-label="Back to your book">
        <Icon cut={openBook} size={22} />
        <span className="piece-name">Back to your book</span>
      </a>
    </AwayView>
  );
}
