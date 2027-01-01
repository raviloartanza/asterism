/**
 * A photo put on a page travels from where it was taken to its place, and is pressed flat
 * there, as a sticker is (DESIGN.md, Photos and Mounts; Effects, Sticker peel + press).
 * Meanwhile its frame and its bar wait. Under less motion it fades in where it lies.
 */
import { durationOf } from "@/ui/dock";

/** How far it gives as it is pressed. */
const SQUASH = 0.97;

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const centre = (box: DOMRect) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

const press = (element: HTMLElement) =>
  element.animate([{ scale: 1 }, { scale: SQUASH, offset: 0.4 }, { scale: 1 }], {
    duration: durationOf("--duration-press"),
    easing: token("--ease-feedback") || "ease",
  });

/** The photo's own picture, over everything, while it is on its way. */
function ghostOf(print: HTMLCanvasElement) {
  const at = print.getBoundingClientRect();
  const ghost = Object.assign(document.createElement("canvas"), { width: print.width, height: print.height, className: "photo-ghost" });
  ghost.getContext("2d")?.drawImage(print, 0, 0);
  Object.assign(ghost.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px` });
  return ghost;
}

/**
 * The items `ids` of the pages in `stage` have just been put there; the first came from `from`,
 * where it was seen, if it was.
 */
export function land(stage: HTMLElement, ids: readonly string[], from: DOMRect | null) {
  const elements = ids.flatMap((id) => stage.querySelector<HTMLElement>(`[data-item="${id}"]`) ?? []);
  if (!elements.length || !elements[0].animate) return;
  if (calm()) {
    for (const element of elements) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: durationOf("--duration-reduced") });
    return;
  }
  const print = from && elements[0].querySelector<HTMLCanvasElement>("canvas.page-print");
  if (!from || !print) return void elements.forEach(press);
  const [first, ...others] = elements;
  others.forEach(press);
  const ghost = ghostOf(print);
  const to = first.getBoundingClientRect();
  const [start, end] = [centre(from), centre(to)];
  stage.append(ghost);
  stage.dataset.landing = "";
  first.style.visibility = "hidden";
  const travel = ghost.animate(
    [
      { translate: `${start.x - end.x}px ${start.y - end.y}px`, scale: Math.max(from.width, from.height) / Math.max(to.width, to.height) },
      { translate: "0px 0px", scale: 1 },
    ],
    { duration: durationOf("--duration-panel-open"), easing: token("--ease-panel-open") || "ease" },
  );
  const arrived = () => {
    ghost.remove();
    first.style.visibility = "";
    delete stage.dataset.landing;
    press(first);
  };
  void travel.finished.then(arrived, arrived);
}
