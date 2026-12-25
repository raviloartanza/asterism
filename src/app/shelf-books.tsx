"use client";

/**
 * The books on the shelf, as things to use: a button over each spine, in reading order, so
 * that what the pointer can do the keyboard can (DESIGN.md, Accessibility; Effects: Shelf
 * hover). Where the room is drawn the buttons are clear and the book shows behind; in the
 * flat room each draws its own spine.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { DESCRIPTIONS } from "@/book/models";
import { titleShown } from "@/book/title";
import { labelPlaces } from "./label-places";
import { paintLabels } from "./labels";
import type { Niche, Row, Spot } from "./shelf-layout";
import { SpineLabel } from "./spine-label";

/** Room about a row for a leaning book and a focus ring. */
const AIR = 10;

export const spineName = ({ row, model, title }: Pick<Spot, "row" | "model" | "title">) =>
  row === 0 ? `Blank ${DESCRIPTIONS[model].name} book` : `${titleShown(title)}, ${DESCRIPTIONS[model].name}`;

/** The pictures of the spines' labels, for the flat room, by book and title. */
function useLabelPictures(spots: Spot[], wanted: boolean) {
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const keys = spots.map(({ model, title, across }) => `${model} ${across.toFixed(3)} ${title}`).join("\n");

  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    // One book at a time, those first on the shelf first: all at once, a shelf of many books
    // would be painted in one task.
    void (async () => {
      const made: Record<string, string> = {};
      for (const [at, { model, title, across }] of spots.entries()) {
        const { spine } = await paintLabels(model, title, across);
        if (gone) return;
        made[`${model} ${title}`] = spine.toDataURL();
        if (at % 8 === 7 || at === spots.length - 1) setPictures((were) => ({ ...were, ...made }));
      }
    })();
    return () => {
      gone = true;
    };
    // What a picture shows is in `keys`; the spots' places change with every measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, wanted]);

  return pictures;
}

export function ShelfBooks({
  spots,
  niches,
  flat,
  leaning,
  away,
  wanted,
  onFocused,
  onLean,
  onPress,
  onSlide,
}: {
  spots: Spot[];
  niches: readonly [Niche, Niche];
  flat: boolean;
  leaning: string | null;
  /** The book of the visitor's that is off the shelf. */
  away: string | null;
  /** The spine that is to take the focus, once it is there. */
  wanted: string | null;
  onFocused: () => void;
  onLean: (key: string | null) => void;
  onPress: (key: string, touch: boolean) => void;
  /** A row was slid under the finger, this many pixels to the left. */
  onSlide: (row: Row, offset: number) => void;
}) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const pointer = useRef("");
  const [slid, setSlid] = useState<[number, number]>([0, 0]);
  const pictures = useLabelPictures(spots, flat);

  useEffect(() => {
    const button = wanted === null ? undefined : buttons.current.get(wanted);
    if (!button) return;
    button.focus({ preventScroll: true });
    // Out of reach for a moment yet: asked again at the next drawing.
    if (document.activeElement !== button) return;
    // A row that slides is slid until the book is in sight.
    button.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    onFocused();
  });

  const leant = spots.find((spot) => spot.key === leaning && spot.key !== away);

  return (
    <div className="shelf-books">
      {niches.map((niche) => {
        const own = spots.filter((spot) => spot.row === niche.row);
        const width = niche.right - niche.left;
        return (
          <div
            key={niche.row}
            className="shelf-niche"
            data-row={niche.row}
            data-slides={niche.slides > 0 || undefined}
            // Below as above: a spine that leans turns about its foot, one corner under the floor.
            style={{ left: niche.left, top: niche.top - AIR, width, height: niche.bottom - niche.top + 2 * AIR }}
            onScroll={(event) => {
              const offset = event.currentTarget.scrollLeft;
              setSlid((was) => (niche.row === 0 ? [offset, was[1]] : [was[0], offset]));
              onSlide(niche.row, offset);
            }}
          >
            {own.length ? (
              <ul aria-label={niche.row === 0 ? "Blank books" : "Your books"} style={{ width: width + niche.slides }}>
                {own.map((spot) => (
                  <li key={spot.key}>
                    <button
                      ref={(element) => {
                        if (element) buttons.current.set(spot.key, element);
                        else buttons.current.delete(spot.key);
                      }}
                      type="button"
                      className="spine"
                      data-book={spot.key}
                      data-leaning={spot.key === leaning || undefined}
                      data-away={spot.key === away || undefined}
                      aria-label={spineName(spot)}
                      style={{
                        left: spot.rect.x - niche.left,
                        top: spot.rect.y - niche.top + AIR,
                        width: spot.rect.width,
                        height: spot.rect.height,
                        rotate: `${-spot.stand.lean}rad`,
                      }}
                      onPointerEnter={(event: PointerEvent) => event.pointerType === "mouse" && onLean(spot.key)}
                      onPointerLeave={(event: PointerEvent) => event.pointerType === "mouse" && onLean(null)}
                      onPointerDown={(event) => (pointer.current = event.pointerType)}
                      onFocus={(event) => event.currentTarget.matches(":focus-visible") && onLean(spot.key)}
                      onBlur={() => spot.key === leaning && onLean(null)}
                      onKeyDown={(event) => event.key === "Escape" && onLean(null)}
                      onClick={(event) => {
                        // A key's press comes as a click that no pointer made.
                        const touch = event.detail > 0 && pointer.current === "touch";
                        pointer.current = "";
                        onPress(spot.key, touch);
                      }}
                    >
                      {flat && (
                        <span className="flat-spine" data-model={spot.model} style={labelPlaces(spot.model)} aria-hidden="true">
                          {pictures[`${spot.model} ${spot.title}`] && <SpineLabel model={spot.model} src={pictures[`${spot.model} ${spot.title}`]} />}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="shelf-empty">{"Take one. They're blank."}</p>
            )}
          </div>
        );
      })}
      {leant && (
        <p
          key={leant.key}
          className="book-tag"
          aria-hidden="true"
          style={
            {
              left: leant.rect.x + leant.rect.width / 2 - slid[leant.row],
              top: leant.rect.y,
            } as CSSProperties
          }
        >
          {leant.row === 0 ? DESCRIPTIONS[leant.model].name : titleShown(leant.title)}
        </p>
      )}
    </div>
  );
}
