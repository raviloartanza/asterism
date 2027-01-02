"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { newBook, newTextBox, textHeight } from "@/book/new";
import { READY_STYLES } from "@/book/styles";
import { TYPEFACES, type TypefaceId } from "@/book/typefaces";
import { PAPER_TONES, type TextBox } from "@/book/types";
import { drawPage, loadPage } from "@/page/draw-page";
import { FlatPage } from "@/page/flat-page";
import { measureLines } from "@/page/measure-lines";
import { loadTypeface } from "@/page/typefaces";
import { useEditing } from "@/page/use-editing";
import { createBookStore } from "@/store/book-store";
import { Button } from "@/ui/button";
import { labDrawings, labPhotos, labStickers, serveLabPictures } from "./pictures";
// The flat page wears what it wears in the open book: a drawing lies on it by these.
import "../editor.css";

/** Short words, breaks typed by hand, long words that wrap, each way of aligning, a tilt. */
const SAMPLES = [
  { id: "left", y: 150, text: "An ox in a fog is on to us, as it is to be", align: "left" },
  // Room between the letters too, so that every typeface is compared with it.
  { id: "centre", y: 470, width: 900, text: "Sea air\nGulls, all morning\n\nLemon cake at four", align: "centre", letterSpacing: 0.08 },
  {
    id: "right",
    y: 790,
    text: "Extraordinarily unhurried photosynthesis; misunderstandings everywhere, notwithstanding 1234567890.",
    align: "right",
  },
  {
    id: "tilted",
    y: 1180,
    text: "A tilted note, underlined, that runs onto a second line and a third",
    align: "left",
    tilt: -11,
    underline: true,
  },
] as const;

/** What a box can wear beside its typeface: foil, room between letters, a rule under them. */
const LOOKS = [
  { id: "gold", y: 170, text: "Clear skies", align: "left", typeface: "cinzel", weight: 600, size: 84, letterSpacing: 0.04, finish: "gold" },
  {
    id: "silver",
    y: 460,
    text: "Sea air\nGulls at noon",
    align: "centre",
    typeface: "caveat",
    weight: 700,
    size: 72,
    letterSpacing: 0.1,
    underline: true,
    finish: "silver",
  },
  {
    id: "spaced",
    y: 800,
    text: "Extraordinarily unhurried photosynthesis; misunderstandings everywhere.",
    align: "right",
    typeface: "instrument-sans",
    size: 46,
    letterSpacing: 0.2,
  },
  {
    id: "tilted",
    y: 1180,
    text: "A tilted note in gold, underlined, on two lines",
    align: "left",
    typeface: "permanent-marker",
    size: 56,
    tilt: -11,
    underline: true,
    finish: "gold",
  },
] as const;

/** Words for each of the eight ready styles, one under another, in the order they are offered. */
const WORDS = [
  [130, "Summer at Rügen", "centre"],
  [290, "The first week", "centre"],
  [420, "two days’ walk to the north", "left"],
  [545, "Gulls all morning, lemon cake at four", "right"],
  [700, "Dear June, the water was very cold", "left"],
  [860, "Ferry 0412, deck seats, paid", "left"],
  [1015, "We swam!", "centre"],
  [1180, "We took the early boat and ate on the deck.", "centre"],
] as const;

const STYLED = READY_STYLES.map(({ id, look }, index) => {
  const [y, text, align] = WORDS[index];
  return { id, y, text, align, width: 800, ...look };
});

/** A page a visitor could have made with five of the styles. */
const VISIT = [
  { from: "gold-title", y: 160, text: "Clear skies", align: "centre" },
  { from: "map-note", y: 290, text: "Sassnitz, the last week of June", align: "centre" },
  { from: "handwriting", y: 520, text: "Gulls all morning.\nLemon cake at four,\nthen the long way home.", align: "left", tilt: -3 },
  { from: "typed", y: 900, text: "Ferry 0412 · deck seats · paid", align: "left" },
  { from: "marker", y: 1130, text: "We swam!", align: "right", tilt: 6 },
] as const;

const VISITED = VISIT.map(({ from, ...given }) => ({
  ...READY_STYLES.find((style) => style.id === from)!.look,
  id: from,
  width: 800,
  ...given,
}));

/** The pages that are not one typeface's. */
const SETS = {
  looks: { name: "Foil and spacing", boxes: LOOKS },
  styles: { name: "Ready styles", boxes: STYLED },
  visit: { name: "A visitor’s page", boxes: VISITED },
  photos: { name: "Photos and mounts", boxes: [] },
  stickers: { name: "Cut-out stickers", boxes: [] },
  // Writing under the marker of the first drawing.
  drawings: {
    name: "Drawings",
    boxes: [
      { id: "under", y: 190, width: 700, text: "Sea air, gulls all morning", align: "centre", size: 72 },
      { id: "under-rose", y: 1120, width: 600, text: "and lemon cake", align: "centre", size: 60, colour: "dusk" },
    ] as const,
  },
};
type Shown = TypefaceId | keyof typeof SETS;
const isSet = (shown: Shown): shown is keyof typeof SETS => Object.hasOwn(SETS, shown);

const SIZE = { width: 1080, height: 1440 };

const never = () => () => {};

/** The test picks the face on the page: the application reads nothing from its address. */
export function Lab() {
  const [typeface, setTypeface] = useState<Shown>();
  // Off until the page listens, so that a choice is never made too soon to be heard.
  const listening = useSyncExternalStore(never, () => true, () => false);
  if (typeface) return <Compared typeface={typeface} />;
  return (
    <label className="block p-4">
      Typeface
      <select disabled={!listening} defaultValue="" onChange={(event) => setTypeface(event.target.value as Shown)}>
        <option value="" disabled>
          Choose one
        </option>
        {Object.entries(SETS).map(([id, { name }]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
        {TYPEFACES.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Compared({ typeface }: { typeface: Shown }) {
  const [store] = useState(() => {
    const made = createBookStore();
    let next = 0;
    // The same ids every time, so the paper is the same sheet.
    made.open(newBook({ title: "Drawing lab", now: 0, makeId: () => `lab-${next++}` }));
    return made;
  });
  const book = useSyncExternalStore(store.subscribe, store.book, store.book)!;
  const editing = useEditing(store);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const page = book.pages[0];

  useEffect(() => {
    let gone = false;
    void (async () => {
      if (typeface === "photos" || typeface === "stickers") {
        serveLabPictures();
        const { id, items } = store.book()!.pages[0];
        const pictures = typeface === "photos" ? labPhotos(11) : labStickers();
        if (!items.length) for (const item of pictures) store.apply({ type: "add-item", pageId: id, item });
      }
      for (const sample of isSet(typeface) ? SETS[typeface].boxes : SAMPLES) {
        const { y, ...given } = sample;
        const box = newTextBox({ x: 540, width: 620, size: 46, typeface: isSet(typeface) ? "caveat" : typeface, ...given, y, lines: [""] });
        await loadTypeface(box);
        if (gone || store.book()!.pages[0].items.some((item) => item.id === box.id)) continue;
        const lines = measureLines(box.text, box);
        const item: TextBox = { ...box, lines, height: textHeight({ ...box, lines }) };
        store.apply({ type: "add-item", pageId: store.book()!.pages[0].id, item });
      }
      if (typeface === "drawings") {
        const { id, items } = store.book()!.pages[0];
        // Over the writing, as a hand draws over what is there.
        for (const item of labDrawings()) if (!items.some((one) => one.id === item.id)) store.apply({ type: "add-item", pageId: id, item });
      }
      (await loadPage(store.book()!.pages[0], SIZE)).release();
      if (!gone) setReady(true);
    })();
    return () => {
      gone = true;
    };
  }, [store, typeface]);

  useEffect(() => {
    if (!ready) return;
    let gone = false;
    void loadPage(page, SIZE).then((photos) => {
      if (!gone) {
        drawPage(canvas.current!.getContext("2d")!, page, SIZE, photos);
        // Says which paper it now shows.
        canvas.current!.dataset.paper = page.paper.kind;
        canvas.current!.dataset.tone = page.paper.tone;
      }
      photos.release();
    });
    return () => {
      gone = true;
    };
  }, [ready, page]);

  return (
    <div data-ready={ready} data-lines={JSON.stringify(page.items.map((box) => box.kind === "text" && box.lines))} className="relative h-360 w-540 bg-surface">
      <FlatPage
        page={page}
        number={1}
        rect={{ x: 0, y: 0, ...SIZE }}
        pixels={SIZE}
        spine="right"
        editing={editing}
      />
      <canvas ref={canvas} {...SIZE} data-drawn className="absolute top-0 left-270" />
      {/* Below the two pages, out of what is compared. */}
      <div className="absolute top-360 left-0 flex gap-2">
        {(["lined", "squared"] as const).map((kind) => (
          <Button key={kind} className="px-3" onClick={() => store.apply({ type: "set-paper", pageId: page.id, paper: { kind, tone: "white" } })}>
            {kind} paper
          </Button>
        ))}
        {PAPER_TONES.map((tone) => (
          <Button key={tone} className="px-3" onClick={() => store.apply({ type: "set-paper", pageId: page.id, paper: { kind: "textured", tone } })}>
            {tone} tone
          </Button>
        ))}
        {/* Large letters asked for at the very foot, where only the paper's last line holds them. */}
        <Button
          className="px-3"
          onClick={() => {
            const box = newTextBox({ id: "low", x: 300, y: 1400, width: 500, size: 84, typeface: isSet(typeface) ? "caveat" : typeface, text: "Hgpy", lines: ["Hgpy"] });
            store.apply({ type: "add-item", pageId: page.id, item: box });
          }}
        >
          A word at the foot
        </Button>
        <Button
          className="px-3"
          onClick={() =>
            page.items.forEach((item) => item.kind === "text" && store.apply({ type: "change-item", pageId: page.id, item: { ...item, finish: "gold" } }))
          }
        >
          All in gold
        </Button>
      </div>
    </div>
  );
}
