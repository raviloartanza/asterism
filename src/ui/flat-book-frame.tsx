import { BINDING, type Layout } from "@/book/open-book";
import { PAGE_WIDTH, type Model } from "@/book/types";

/**
 * The open book in flat card: what surrounds the pages while the 3D book is on its way,
 * and on a device that cannot draw it (PRD NFR-09).
 */
export function FlatBookFrame({ layout, model }: { layout: Layout; model: Model }) {
  const { spine, gutter, scale, right } = layout;
  const block = BINDING.block * scale;
  const rim = block + BINDING.cover * scale;
  const page = PAGE_WIDTH * scale;
  return (
    <div aria-hidden="true" data-frame className="absolute inset-0">
      <div
        className="flat-cover"
        data-model={model}
        style={{
          left: spine - gutter - page - rim,
          top: right.y - rim,
          width: 2 * (gutter + page + rim),
          height: right.height + 2 * rim,
          borderRadius: 14 * scale,
          padding: BINDING.cover * scale * 0.5,
        }}
      >
        <div className="size-full bg-paper-kraft" />
      </div>
      {[-1, 1].map((side) => (
        <div
          key={side}
          className="flat-block"
          style={{
            left: side < 0 ? spine - gutter - page - block : spine,
            top: right.y - block,
            width: gutter + page + block,
            height: right.height + 2 * block,
            borderRadius: 6 * scale,
          }}
        />
      ))}
      <div
        className="flat-gutter"
        style={{ left: spine - gutter, top: right.y, width: 2 * gutter, height: right.height }}
      />
    </div>
  );
}
