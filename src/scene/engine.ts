/**
 * The one engine (docs/ARCHITECTURE.md, "Sky, cover, scene"): one canvas and one renderer for
 * the closed book and the open one, the canvas standing wherever the book that is shown stands,
 * with a copy of the last frame left where it stood. A frame is drawn only when something moves.
 */
import { breathe, closedStage } from "./closed";
import { createCanvas, stagingReadout } from "./canvas";
import type { Tiles } from "./grain.worker";
import { createRenderer } from "./graphics";
import { skinOf } from "./leather";
import type { Toward } from "./motion";
import { openBook, type SheetSpec, type TurnHandle, type View } from "./open";
import { budgetFor, ratioAt, stepFor } from "./quality";

export type { SheetSpec, Sides, TurnHandle, View } from "./open";

export type Scene = {
  readonly backend: "webgpu" | "webgl2";
  /** The closed book stands in `frame`, which it fills. Resolves once it has drawn it there. */
  stand(frame: HTMLElement): Promise<void>;
  /** Another sheet of gold for the closed book (src/cover/gold.ts), drawn at once. */
  dress(gold: HTMLCanvasElement): void;
  /** The pointer is here, as the book sees it, while the book holds still: the light goes to it. */
  light(x: number, y: number): void;
  /** The pointer is here: the book turns a little toward it. */
  tilt(x: number, y: number): void;
  /** The one slow sway of arriving by touch. */
  sway(): void;
  /** From now on the open book is drawn, in `host`. */
  open(host: HTMLElement): void;
  /** Draws the open book at rest. */
  show(view: View): void;
  /** Hands pictures to the graphics card ahead of a turn. */
  prepare(pictures: HTMLCanvasElement[]): void;
  /**
   * Lays the sheet over the page it starts on, in its exact colours, and draws it at once.
   * `done` is told, in the frame that shows the result, whether the page was turned.
   */
  turn(spec: SheetSpec, done: (turned: boolean) => void): TurnHandle;
  /** The theme mode changed. */
  theme(): void;
  dispose(): void;
};

/** The grain of the leather is fine enough at this, on every device. */
const GRAIN = 512;

/** The leather's tiles, made beside the page. */
const tiles = () =>
  new Promise<Tiles>((resolve, reject) => {
    const worker = new Worker(new URL("./grain.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Tiles>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (error) => {
      worker.terminate();
      reject(error);
    };
    worker.postMessage(GRAIN);
  });

export async function createScene(onLost: () => void): Promise<Scene> {
  const [{ renderer, canvas, backend, rest, unlisten }, made] = await Promise.all([createRenderer(onLost), tiles()]);
  renderer.setClearColor(0x000000, 0);
  await breathe();
  const skin = skinOf(made);
  await breathe();
  const closed = await closedStage(renderer, skin);

  let mode: "closed" | "open" | null = null;
  let opened: ReturnType<typeof openBook> | null = null;
  let frame: HTMLElement | null = null;
  let still: HTMLCanvasElement | null = null;
  let built: Promise<unknown> | null = null;
  let drawable = false;
  let gone = false;
  let request = 0;
  let last = 0;
  let step = 0;
  const times = new Float32Array(60);
  let timed = 0;
  let readout: HTMLElement | null = null;

  const report = (rate: number | null) => {
    if (readout) readout.textContent = `${rate ?? "–"} fps · step ${step} · ${backend}`;
  };

  /** Steps quality down, never up: what a device could not hold once it will not later. */
  const settle = (to: number) => {
    if (to <= step) return;
    step = to;
    opened?.settle(step);
    report(null);
  };
  const judge = (frames: Float32Array, count: number) => {
    if (count < 6) return;
    const judged = Math.min(count, frames.length);
    let total = 0;
    for (let i = 0; i < judged; i++) total += frames[i];
    const each = total / judged;
    settle(stepFor(step, each, budgetFor(window.innerWidth)));
    report(Math.round(1000 / each));
  };

  // ——— The closed book ———

  /** The drawing buffer for the frame's size, at so many device pixels to one of the page's. */
  const fit = (ratio: number) => {
    const width = Math.round(frame!.clientWidth * ratio);
    const height = Math.round(frame!.clientHeight * ratio);
    if (width && height && (canvas.width !== width || canvas.height !== height)) renderer.setSize(width, height, false);
  };
  const draw = () => renderer.render(closed.stage, closed.camera);
  const redraw = () => {
    if (mode === "open") return opened!.redraw();
    if (mode !== "closed" || !drawable) return;
    fit(window.devicePixelRatio);
    draw();
    rest();
  };

  const tick = (now: number) => {
    request = 0;
    if (mode !== "closed" || !drawable) return;
    const passed = last ? Math.min(64, now - last) : 16;
    if (last) times[timed++ % times.length] = now - last;
    last = now;
    const moving = closed.step(passed);
    fit(moving ? ratioAt(step, window.devicePixelRatio) : window.devicePixelRatio);
    draw();
    if (moving) request = requestAnimationFrame(tick);
    else {
      rest();
      judge(times, timed);
    }
  };
  const wake = () => {
    if (mode !== "closed" || request || !drawable) return;
    last = 0;
    timed = 0;
    request = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(request);
    request = 0;
  };

  const sized = new ResizeObserver(() => {
    if (!request) redraw();
  });

  /** The canvas goes to `host`; where it was, what it last showed stays. */
  const place = (host: HTMLElement) => {
    const from = canvas.parentElement;
    if (from === host) return;
    still?.remove();
    still = null;
    if (from) {
      // Drawn again and copied in one go: a canvas keeps no frame once it has been shown.
      redraw();
      still = createCanvas();
      still.width = canvas.width;
      still.height = canvas.height;
      still.style.cssText = canvas.style.cssText;
      still.getContext("2d")!.drawImage(canvas, 0, 0);
      from.prepend(still);
    }
    host.prepend(canvas);
    readout ??= stagingReadout(host);
    if (readout) {
      host.append(readout);
      report(null);
    }
  };

  return {
    backend,

    async stand(element) {
      opened?.leave();
      place(element);
      mode = "closed";
      frame = element;
      sized.disconnect();
      sized.observe(element);
      Object.assign(canvas.style, { width: "100%", height: "100%" });
      if (readout) Object.assign(readout.style, { top: "", bottom: "6px" });
      closed.still();
      fit(window.devicePixelRatio);
      // The programs are built before the first frame, a few at a time.
      built ??= breathe().then(closed.compile);
      await built;
      if (gone || mode !== "closed") return;
      drawable = true;
      redraw();
    },

    dress(gold) {
      closed.dress(gold);
      if (!request) redraw();
    },

    light(x, y) {
      closed.light({ x, y } satisfies Toward);
      wake();
    },

    tilt(x, y) {
      closed.tilt({ x, y });
      wake();
    },

    sway() {
      closed.sway();
      wake();
    },

    open(host) {
      stop();
      sized.disconnect();
      place(host);
      mode = "open";
      opened ??= openBook(renderer, skin, { canvas, step: () => step, judge, rest });
      opened.settle(step);
      opened.enter();
      if (readout) Object.assign(readout.style, { top: "6px", bottom: "auto" });
    },

    show(view) {
      if (mode === "open") opened!.show(view);
    },

    prepare(pictures) {
      opened?.prepare(pictures);
    },

    turn(spec, done) {
      return opened!.turn(spec, done);
    },

    theme() {
      closed.theme();
      opened?.theme();
      if (!request) redraw();
    },

    dispose() {
      gone = true;
      stop();
      sized.disconnect();
      rest();
      unlisten();
      closed.dispose();
      opened?.dispose();
      skin.dispose();
      renderer.dispose();
      canvas.remove();
      still?.remove();
      readout?.remove();
    },
  };
}
