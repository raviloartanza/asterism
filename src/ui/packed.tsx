"use client";

/**
 * A catalogue's tiles, packed (pack.ts): one list in the order of reading, each tile laid
 * where it belongs, so that the Tab key goes as the eye does. The list takes the width it is
 * given; a tile that moves, as another comes or goes, glides there.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { columnsFor, pack } from "./pack";

const GAP = 12;

export type Tile = {
  key: string;
  /** Its height to its width. */
  ratio: number;
  children: ReactNode;
};

export function Packed({
  ref,
  label,
  className,
  tiles,
  most,
}: {
  ref?: Ref<HTMLUListElement>;
  label: string;
  className: string;
  tiles: readonly Tile[];
  /** The most a tile is high, in CSS pixels. */
  most: number;
}) {
  const own = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  /** Once it has stood as it is, what moves glides: at first it simply lies there. */
  const [settled, setSettled] = useState(false);
  useLayoutEffect(() => {
    const list = own.current!;
    const measure = () => setWidth(list.clientWidth);
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(list);
    return () => watch?.disconnect();
  }, []);
  useEffect(() => {
    if (!width || settled) return;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [width, settled]);

  const columns = columnsFor(width, GAP);
  const column = Math.max(0, (width - GAP * (columns - 1)) / columns);
  const heights = tiles.map((tile) => Math.min(most, column * tile.ratio));
  const placed = pack(heights, columns, GAP);

  return (
    <ul
      ref={(element) => {
        own.current = element;
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      }}
      className={className}
      aria-label={label}
      data-rises
      data-settled={settled || undefined}
      style={{ height: placed.height }}
    >
      {tiles.map((tile, index) => (
        <li
          key={tile.key}
          style={{
            width: column,
            height: heights[index],
            translate: `${placed.at[index].column * (column + GAP)}px ${placed.at[index].y}px`,
          }}
        >
          {tile.children}
        </li>
      ))}
    </ul>
  );
}
