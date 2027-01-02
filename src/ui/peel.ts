/**
 * A sticker coming off its sheet (DESIGN.md, Effects, Sticker peel + press): its lower right
 * corner lifts and curls, showing the paper's back, and lies down again as it is carried.
 */
import { durationOf } from "./dock";

/** How far the corner comes at its furthest, and where it stays while carried: shares of both sides. */
const CURL = { most: 0.62, carried: 0.24 };

/** The sticker's own silhouette in the colour of its back, shaded toward the fold. */
function backOf(front: HTMLCanvasElement, paper: string, shade: string) {
  const back = Object.assign(document.createElement("canvas"), { width: front.width, height: front.height });
  const context = back.getContext("2d")!;
  context.drawImage(front, 0, 0);
  context.globalCompositeOperation = "source-in";
  const fall = context.createLinearGradient(front.width, front.height, front.width * 0.5, front.height * 0.5);
  fall.addColorStop(0, paper);
  fall.addColorStop(1, shade);
  context.fillStyle = fall;
  context.fillRect(0, 0, front.width, front.height);
  return back;
}

/** Where the paper ends toward the upper left and the lower right, as x + y on its canvas. */
type Corner = { near: number; far: number };

/** Draws `front` with its lower right corner folded over, `curl` of the way along the paper. */
function fold(context: CanvasRenderingContext2D, front: HTMLCanvasElement, back: HTMLCanvasElement, curl: number, corner: Corner, shadow: string) {
  const { width, height } = front;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  // The fold runs where x + y is `at`; beyond it the corner has left the sheet.
  const at = corner.far - (curl * (corner.far - corner.near)) / 2;
  const half = (beyond: boolean) => {
    context.beginPath();
    const far = width + height;
    if (beyond) {
      context.moveTo(at + far, -far);
      context.lineTo(-far, at + far);
      context.lineTo(far * 2, far * 2);
    } else {
      context.moveTo(at + far, -far);
      context.lineTo(-far, at + far);
      context.lineTo(-far, -far);
    }
    context.closePath();
    context.clip();
  };
  context.save();
  half(false);
  context.drawImage(front, 0, 0);
  context.restore();
  if (curl <= 0.001) return;
  context.save();
  // Mirrored in the fold line: what lay beyond it now lies over the sticker, back up.
  context.transform(0, -1, -1, 0, at, at);
  half(true);
  context.shadowColor = shadow;
  context.shadowBlur = width * 0.05;
  context.shadowOffsetX = -width * 0.012;
  context.shadowOffsetY = -width * 0.012;
  context.drawImage(back, 0, 0);
  context.restore();
}

/**
 * The picture carried off a sheet: a copy of `picture` over where that stands, whose corner
 * lifts and curls as it comes away. `flatten` lays it flat again before it is pressed down.
 */
export function peeled(picture: HTMLCanvasElement, { paper, shade, shadow }: { paper: string; shade: string; shadow: string }) {
  const [near, far] = (picture.dataset.corner ?? `0 ${picture.width + picture.height}`).split(" ").map(Number);
  const box = picture.getBoundingClientRect();
  const front = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height });
  front.getContext("2d")!.drawImage(picture, 0, 0);
  const ghost = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height });
  ghost.className = "photo-ghost sticker-ghost";
  Object.assign(ghost.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
  const context = ghost.getContext("2d")!;
  context.drawImage(front, 0, 0);
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (calm) return { ghost, flatten: () => {} };
  const back = backOf(front, paper, shade);
  let frame = 0;
  let curl = 0;
  const run = (through: (share: number) => number, duration: number) => {
    cancelAnimationFrame(frame);
    const from = performance.now();
    const step = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - from) / (duration || 1)));
      curl = through(share);
      fold(context, front, back, curl, { near, far }, shadow);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  // Up to its furthest in the first half, then settling as it is carried: 260 ms.
  run((share) => (share < 0.5 ? CURL.most * Math.sin(share * Math.PI) : CURL.carried + (CURL.most - CURL.carried) * Math.cos((share - 0.5) * Math.PI)), 260);
  return {
    ghost,
    flatten: () => {
      const from = curl;
      run((share) => from * (1 - share), durationOf("--duration-press"));
    },
  };
}
