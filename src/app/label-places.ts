/**
 * Where each model's labels lie on its flat cover and spine (no graphics), as shares the
 * style sheet reads: the same places as on the drawn book.
 */
import type { CSSProperties } from "react";
import { DESCRIPTIONS } from "@/book/models";
import { BINDING } from "@/book/open-book";
import { PAGE_HEIGHT, PAGE_WIDTH, type Model } from "@/book/types";

/** The board's half height, in units of a page's width. */
const TOP = (PAGE_HEIGHT / 2 + BINDING.block + BINDING.cover) / PAGE_WIDTH;

const percent = (share: number) => `${+(share * 100).toFixed(2)}%`;
/** A thing `length` tall whose middle stands `raised` above the book's: its top, as a share. */
const from = (raised: number, length: number) => percent((TOP - raised - length / 2) / (2 * TOP));

export function labelPlaces(model: Model) {
  const { label, spine } = DESCRIPTIONS[model];
  const channel = DESCRIPTIONS[model].channel ?? BINDING.gutter;
  /** The board's reach from the spine. */
  const reach = (channel + PAGE_WIDTH + BINDING.block + BINDING.cover) / PAGE_WIDTH;
  const middle = channel / PAGE_WIDTH + 0.5 + (label.aside ?? 0);
  return {
    "--spine-top": from(spine.raised, spine.length),
    "--spine-height": percent(spine.length / (2 * TOP)),
    "--spine-left": percent((1 - spine.share) / 2),
    "--spine-width": percent(spine.share),
    // Where the slip lies on a spine's strip of paper: what is left of it above and beside.
    ...(spine.slip && { "--slip-inset": `${percent((1 - spine.slip.along) / 2)} ${percent((1 - spine.slip.across) / 2)}` }),
    "--cover-top": from(label.raised, label.height),
    "--cover-height": percent(label.height / (2 * TOP)),
    "--cover-left": percent((middle - label.width / 2) / reach),
    "--cover-width": percent(label.width / reach),
  } as CSSProperties;
}
