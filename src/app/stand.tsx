/** What the closed book's page and the views in its place are both laid out by. */
import type { CSSProperties } from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import { WORDMARK } from "@/sky/wordmark";
import { Icon } from "@/ui/icons/icon";
import * as icons from "@/ui/icons/meanings";

/** The closed book's measure, for the styles: the book and the sky are both placed by it. */
export const MEASURE = {
  "--cover-ratio": CLOSED_BOOK.width / CLOSED_BOOK.height,
  "--laptop-share": CLOSED_BOOK.heightShare,
  "--tablet-share": CLOSED_BOOK.tabletShare,
  "--width-share": CLOSED_BOOK.widthShare,
  "--tail-share": CLOSED_BOOK.tail / CLOSED_BOOK.width,
} as CSSProperties;

/** The contact section of the main application, where a problem is reported. */
const CONTACT = "https://piloo.site/#contacts";

export function ReportPiece() {
  return (
    <a href={CONTACT} className="piece" data-piece="report" data-tip="Report a problem" aria-label="Report a problem">
      <Icon of={icons.report} size={20} />
      <span className="piece-name">Report</span>
    </a>
  );
}

/** The application's mark and name, in the sky's corner. */
export function SkyName() {
  return (
    <h1 className="sky-name" data-keep-clear>
      <span className="sky-mark" aria-hidden="true">
        <span className="sky-logo" />
        <span className="sky-logo" />
      </span>
      <svg
        className="sky-word"
        viewBox={WORDMARK.viewBox}
        style={{ width: `${WORDMARK.width}em`, height: `${WORDMARK.height}em` }}
        aria-hidden="true"
        focusable="false"
      >
        <path d={WORDMARK.d} />
      </svg>
      <span className="sr-only">Asterism</span>
    </h1>
  );
}
