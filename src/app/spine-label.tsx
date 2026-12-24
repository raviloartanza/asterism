import { DESCRIPTIONS } from "@/book/models";
import type { Model } from "@/book/types";

/**
 * The picture of a spine's label on a flat book. Where the label is a slip on a strip of the
 * model's own paper, the slip is laid again on its own, so that by night the strip can take
 * the light of the book and the slip that of a label (globals.css).
 */
export function SpineLabel({ model, src }: { model: Model; src: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- painted here, in the browser */}
      <img alt="" src={src} />
      {/* eslint-disable-next-line @next/next/no-img-element -- painted here, in the browser */}
      {DESCRIPTIONS[model].spine.slip && <img alt="" src={src} className="flat-slip" />}
    </>
  );
}
