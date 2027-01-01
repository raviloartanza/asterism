"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { newPhoto } from "@/book/photo";
import { MOUNTS, PAPER_KINDS, PAPER_TONES, type Page, type Paper } from "@/book/types";
import { drawPage, loadPage } from "@/page/draw-page";
import { serveLabPictures, SHAPES } from "../pictures";

/** Where each mount's photo lies on the page, and how wide it is. */
const PLACES = [
  { x: 310, y: 250, width: 460, tilt: -4 },
  { x: 770, y: 390, width: 380, tilt: 3 },
  { x: 330, y: 720, width: 430, tilt: 2 },
  { x: 750, y: 900, width: 500, tilt: -3 },
  { x: 430, y: 1180, width: 560, tilt: 1.5 },
] as const;

const pageOf = (paper: Paper, seeds: number): Page => ({
  id: "lab-mounts",
  bookId: "lab",
  paper,
  items: MOUNTS.map((mount, index) => {
    const [width, height] = SHAPES[index];
    const { x, y, tilt, width: wide } = PLACES[index];
    const photo = newPhoto({ id: `m${index}`, photo: `lab-${index}`, natural: { width, height }, x, y, mount, seed: seeds + index * 977 });
    return { ...photo, width: wide, height: (wide * height) / width, tilt };
  }),
});

function Drawn({ paper, wide, seed }: { paper: Paper; wide: number; seed: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = { width: wide, height: Math.round((wide * 4) / 3) };
  const { kind, tone } = paper;
  useEffect(() => {
    let gone = false;
    const page = pageOf({ kind, tone }, seed);
    void loadPage(page, size).then((photos) => {
      if (!gone) {
        drawPage(canvas.current!.getContext("2d")!, page, size, photos);
        canvas.current!.dataset.drawn = "";
      }
      photos.release();
    });
    return () => {
      gone = true;
    };
  }, [kind, tone, wide, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} {...size} aria-label={`${kind} ${tone}`} />;
}

const never = () => () => {};

export function Mounts() {
  const listening = useSyncExternalStore(never, () => true, () => false);
  /** How many times pictures have been chosen: nothing is drawn before, so none is held over. */
  const [served, setServed] = useState(0);
  /** One page large, or every paper and colour at the size a laptop shows a page. */
  const [one, setOne] = useState<Paper | null>(null);
  const [seed, setSeed] = useState(11);
  const [wide, setWide] = useState(1080);
  return (
    <div className="min-h-dvh w-max bg-surface p-2">
      <div className="flex gap-2 pb-2 text-label">
        <label>
          Pictures, five of them
          <input
            type="file"
            multiple
            disabled={!listening}
            accept="image/jpeg"
            onChange={(event) => {
              serveLabPictures([...(event.target.files ?? [])]);
              setServed(served + 1);
            }}
          />
        </label>
        <label>
          Page
          <select
            disabled={!served}
            value={one ? `${one.kind} ${one.tone}` : ""}
            onChange={(event) => {
              const [kind, tone] = event.target.value.split(" ") as [Paper["kind"], Paper["tone"]];
              setOne(event.target.value ? { kind, tone } : null);
            }}
          >
            <option value="">Every paper and colour</option>
            {PAPER_KINDS.flatMap((kind) =>
              PAPER_TONES.map((tone) => (
                <option key={`${kind} ${tone}`}>
                  {kind} {tone}
                </option>
              )),
            )}
          </select>
        </label>
        <label>
          Width of the one page
          <input type="number" step={1080} value={wide} onChange={(event) => setWide(Number(event.target.value) || 1080)} />
        </label>
        <label>
          Seed
          <input type="number" value={seed} onChange={(event) => setSeed(Number(event.target.value))} />
        </label>
      </div>
      {served > 0 &&
        (one ? (
          <Drawn key={served} paper={one} wide={wide} seed={seed} />
        ) : (
          <div className="grid grid-cols-5 gap-2">
            {PAPER_TONES.flatMap((tone) =>
              PAPER_KINDS.map((kind) => <Drawn key={`${served} ${kind} ${tone}`} paper={{ kind, tone }} wide={300} seed={seed} />),
            )}
          </div>
        ))}
    </div>
  );
}
