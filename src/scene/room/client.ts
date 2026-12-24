/**
 * The page's side of the room. It reads what only the page can, hands the room a canvas in
 * a worker so that building and drawing it never hold up the page, and passes on what the
 * interface says. Where a canvas cannot be handed over, the room runs on the page's thread.
 */
import { durationOf } from "../ease";
import { createCanvas, stagingReadout } from "../graphics";
import { colourOf } from "../tokens";
import { BOOK_COLOURS } from "../books";
import type { ShelfBook } from "./books";
import { PAINTS } from "./drawing";
import type { Engine, RoomEvents, RoomInit, RoomSize, RoomTokens } from "./engine";
import type { Rect } from "./framing";
import type { Ask, Call, FromWorker, ToWorker } from "./messages";

export type RoomOptions = {
  /** Where the first paint draws the folded sheet, in the view's pixels. */
  sheet: () => Rect;
  /** How far the Opening stands, for the first frame. */
  progress: () => number;
  night: boolean;
  onLost: () => void;
};

/** The engine as the page has it: what is answered is answered in time. */
export type RoomScene = Pick<Engine, "backend" | "progress" | "theme" | "pointer" | "still" | "pause" | "lean" | "slide" | "release" | "dispose"> & {
  shelve(books: ShelfBook[], away: string | null): Promise<void>;
  grab(key: string): Promise<ReturnType<Engine["grab"]>>;
  lift(key: string | null): Promise<void>;
  picture(): Promise<ImageBitmap | null>;
};

/** A room behind either of the two: in a worker, or on the page's own thread. */
type Drawn = Omit<Engine, Ask> & Pick<RoomScene, Ask>;

const text = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function readTokens(): RoomTokens {
  const names = new Set([
    ...PAINTS.flatMap((paint) => [`day-${paint}`, `night-${paint}`]),
    ...BOOK_COLOURS,
    ...["white", "corn", "glint", "ink", "lamplight"],
  ]);
  return {
    colours: Object.fromEntries([...names].map((name) => [name, colourOf(name).getHex()])),
    popEase: text("--ease-pop"),
    openEase: text("--ease-panel-close"),
    parallax: durationOf(text("--duration-parallax")),
    nightfall: durationOf(text("--duration-nightfall")),
    reduced: durationOf(text("--duration-reduced")),
    shelfHover: durationOf(text("--duration-shelf-hover")),
  };
}

/** The room in a worker, or a rejection where that cannot be done. */
function inWorker(canvas: HTMLCanvasElement, init: Omit<RoomInit, "tokens">, events: RoomEvents): Promise<Drawn> {
  return new Promise((resolve, reject) => {
    // Asked first, so that no worker is started that could be handed nothing.
    if (!canvas.transferControlToOffscreen) return reject(new Error("a canvas cannot be handed over"));
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const fail = () => {
      worker.terminate();
      reject(new Error("the room's worker could not draw"));
    };
    const tell = (message: ToWorker, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    const call = (type: Call) => (...values: unknown[]) => tell({ type, values });
    const waiting = new Map<number, (value: never) => void>();
    let asked = 0;
    const ask = <T>(type: Ask, values: unknown[], transfer: Transferable[] = []) =>
      new Promise<T>((answer) => {
        waiting.set(++asked, answer);
        tell({ type: "ask", id: asked, call: type, values }, transfer);
      });

    let drawing = false;
    // A worker that fails once it draws has taken the room with it.
    worker.onerror = () => (drawing ? events.onLost() : fail());
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === "failed") fail();
      else if (data.type === "lost") events.onLost();
      else if (data.type === "readout") events.onReadout(data.text);
      else if (data.type === "answer") {
        waiting.get(data.id)?.(data.value as never);
        waiting.delete(data.id);
      } else {
        drawing = true;
        resolve({
          backend: data.backend,
          progress: call("progress"),
          theme: call("theme"),
          pointer: call("pointer"),
          still: call("still"),
          pause: call("pause"),
          hidden: call("hidden"),
          resize: call("resize"),
          lean: call("lean"),
          slide: call("slide"),
          release: call("release"),
          shelve: (books, away) => {
            // The pictures are handed over, not copied.
            const pictures = books.flatMap(({ spine, cover }) => [spine, cover]).filter((picture) => picture !== null);
            return ask("shelve", [books, away], pictures);
          },
          grab: (key) => ask("grab", [key]),
          lift: (key) => ask("lift", [key]),
          picture: () => ask("picture", []),
          dispose: () => worker.terminate(),
        });
      }
    };
    const offscreen = canvas.transferControlToOffscreen();
    tell({ type: "init", canvas: offscreen, init: { ...init, tokens: readTokens() } }, [offscreen]);
  });
}

export async function createRoom(host: HTMLElement, options: RoomOptions): Promise<RoomScene> {
  const measure = (): RoomSize => ({
    view: { width: host.clientWidth, height: host.clientHeight },
    sheet: options.sheet(),
    ratio: window.devicePixelRatio,
    width: window.innerWidth,
  });
  let readout: HTMLElement | null = null;
  const events: RoomEvents = {
    onLost: options.onLost,
    onReadout: (line) => {
      if (readout) readout.textContent = line;
    },
  };

  let size = measure();
  const place = () => {
    const canvas = createCanvas();
    canvas.style.width = `${size.view.width}px`;
    canvas.style.height = `${size.view.height}px`;
    host.prepend(canvas);
    return canvas;
  };

  let canvas = place();
  let engine: Drawn;
  try {
    engine = await inWorker(canvas, { ...size, night: options.night, p: options.progress() }, events);
  } catch {
    canvas.remove();
    canvas = place();
    try {
      const { createEngine } = await import("./engine");
      const init = { ...size, night: options.night, p: options.progress(), tokens: readTokens() };
      const own = await createEngine(canvas, init, events);
      engine = { ...own, grab: async (key) => own.grab(key) };
    } catch (error) {
      canvas.remove();
      throw error;
    }
  }
  readout = stagingReadout(host);

  const resize = () => {
    const next = measure();
    const { width, height } = next.view;
    if (!width || !height || (width === size.view.width && height === size.view.height)) return;
    size = next;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    engine.resize(next);
  };
  const resized = new ResizeObserver(resize);
  resized.observe(host);
  const visibility = () => engine.hidden(document.hidden);
  document.addEventListener("visibilitychange", visibility);
  visibility();

  return {
    backend: engine.backend,
    progress: (p) => engine.progress(p),
    theme: (night, within) => engine.theme(night, within),
    pointer: (x, y) => engine.pointer(x, y),
    still: (still) => engine.still(still),
    pause: (paused) => engine.pause(paused),
    lean: (key) => engine.lean(key),
    slide: (row, offset) => engine.slide(row, offset),
    release: () => engine.release(),
    shelve: (books, away) => engine.shelve(books, away),
    grab: (key) => engine.grab(key),
    lift: (key) => engine.lift(key),
    picture: () => engine.picture(),
    dispose() {
      resized.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      engine.dispose();
      canvas.remove();
      readout?.remove();
    },
  };
}
