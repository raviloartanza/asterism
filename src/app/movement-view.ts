/**
 * What a movement of the cover is played with, made ready ahead of it: the pages it shows, the
 * chart its endpapers are printed with, where the shut book stands, and, for the first opening,
 * the map of the wave over the figure.
 */
import type { Layout } from "@/book/open-book";
import type { Constellation } from "@/book/constellation";
import type { Book } from "@/book/types";
import type { ClosedBookHandle } from "@/cover/closed-book";
import type { Pictures } from "@/page/pictures";
import type { MovementView } from "@/scene";
import { paintAhead } from "./use-turning";

/** The leaf of the atlas, drawn by the script that draws the chart (scripts/draw-chart.mts). */
const ENDPAPER = { at: "/sky/endpaper.svg", width: 1560, height: 2088 };

let charted: Promise<HTMLCanvasElement> | null = null;

/** The chart as a picture, drawn once; no larger than the screen can show it. */
function chart() {
  return (charted ??= new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = window.innerWidth >= 1024 ? 768 : 512;
    canvas.height = Math.round((canvas.width * ENDPAPER.height) / ENDPAPER.width);
    const image = new Image();
    image.onload = () => {
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    // Without it the endpapers are plain paper, and the book opens all the same.
    image.onerror = () => {
      charted = null;
      resolve(canvas);
    };
    image.src = ENDPAPER.at;
  }));
}

export async function movementView(
  pictures: Pictures,
  {
    book,
    layout,
    first,
    cover,
    figure,
    holds,
    flash,
  }: {
    book: Book;
    layout: Layout;
    /** The page it lies open at. */
    first: number;
    cover: ClosedBookHandle;
    /** The figure to be gilded, or none where the book has its gold. */
    figure: Constellation | null;
    /** The book holds still for the great wave over the sky before its clasp gives way. */
    holds: boolean;
    /** The book has its gold and is being opened: its figure flashes. */
    flash: boolean;
  },
): Promise<MovementView> {
  const [painted, endpaper] = await Promise.all([
    paintAhead(pictures, book, layout, first),
    chart(),
    cover.lettering(book.title),
  ]);
  const map = figure || flash ? cover.wave() : null;
  return {
    layout,
    ...painted,
    chart: endpaper,
    frame: cover.frame(),
    gilding: figure && map ? { figure, wave: map } : null,
    holds,
    flash: figure ? null : map,
  };
}
