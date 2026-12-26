/**
 * The chart of the first paint, made to live (docs/ARCHITECTURE.md, createSky): its depths
 * shift against each other as the pointer moves, softly, and rest when it rests; the page stars
 * are laid again whenever the window is. A finger has its one slow shift from the styles.
 */
import { chooseStars, paintStars } from "./page-stars";
import { PLACES } from "./places";

/** How long the sky takes to come most of the way to where it is going, ms. */
const SOFT = 220;

export type Sky = {
  /** So many page stars burn. */
  show(count: number): void;
  /** The book gained filled pages: the new stars are lit one after another. */
  light(from: number, to: number): void;
  /** While held, the sky does not move. */
  hold(held: boolean): void;
  dispose(): void;
};

export function createSky(host: HTMLElement): Sky {
  const layers = Array.from(host.querySelectorAll<HTMLElement>("[data-depth]"), (element) => ({
    element,
    /** Its travel over the whole window, px. */
    depth: Number(element.dataset.depth),
    x: 0,
    y: 0,
  }));
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // The pointer, and where the sky stands, from the window's middle in widths and heights.
  let toX = 0;
  let toY = 0;
  let x = 0;
  let y = 0;
  let frame = 0;
  let last = 0;
  let held = false;
  let count = 0;
  let relaying = 0;

  /** Each depth is moved by whole device pixels, so that its lines stay sharp. */
  const lay = () => {
    const ratio = devicePixelRatio || 1;
    for (const layer of layers) {
      const px = Math.round(-x * layer.depth * ratio) / ratio;
      const py = Math.round(-y * layer.depth * ratio) / ratio;
      if (px === layer.x && py === layer.y) continue;
      layer.x = px;
      layer.y = py;
      layer.element.style.transform = `translate3d(${px}px, ${py}px, 0px)`;
    }
  };

  const step = (now: number) => {
    const share = 1 - Math.exp(-Math.min(50, last ? now - last : 16) / SOFT);
    last = now;
    x += (toX - x) * share;
    y += (toY - y) * share;
    const there = Math.abs(toX - x) < 0.005 && Math.abs(toY - y) < 0.005;
    if (there) {
      x = toX;
      y = toY;
    }
    lay();
    frame = there ? 0 : requestAnimationFrame(step);
  };

  const wake = () => {
    if (frame || held || (x === toX && y === toY)) return;
    last = 0;
    frame = requestAnimationFrame(step);
  };

  const follow = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !fine.matches || calm.matches) return;
    toX = event.clientX / innerWidth - 0.5;
    toY = event.clientY / innerHeight - 0.5;
    wake();
  };

  const paint = (was = count) => paintStars(host, count, PLACES, was, chooseStars);
  // What the stars keep clear of moves with the window, and with the fonts as they arrive.
  const relay = () => {
    cancelAnimationFrame(relaying);
    relaying = requestAnimationFrame(() => count && paint());
  };

  addEventListener("pointermove", follow, { passive: true });
  addEventListener("resize", relay);
  void document.fonts?.ready.then(() => count && paint());

  return {
    show(next) {
      count = next;
      paint();
    },
    light(from, to) {
      count = to;
      paint(from);
    },
    hold(next) {
      held = next;
      if (!held) return wake();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    dispose() {
      removeEventListener("pointermove", follow);
      removeEventListener("resize", relay);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(relaying);
      count = 0;
    },
  };
}
