/**
 * How what a panel holds comes and changes (DESIGN.md, Motion): as the panel opens, one after
 * another from the top; as the section or the selection changes, what was there gives way to
 * what comes, and the panel stands still. Only `transform` and `opacity` move.
 */
import { durationOf, token } from "./duration";

/** How many come each in its turn; the rest come with the last of them. */
const ALONE = 8;

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** What comes for itself: a list or grid marked `data-rises` gives each of its pieces. What is
    not seen has no turn. */
const piecesOf = (holder: Element): HTMLElement[] =>
  ([...holder.children] as HTMLElement[]).flatMap((child) =>
    // The head of a low window's panel is the panel's own: it stands.
    child.matches(".side-panel-lead, .side-panel-top, .sr-only") ? [] : child.hasAttribute("data-rises") ? piecesOf(child) : [child],
  );

/** Brings in what a panel holds. With less motion it only fades, all at once. */
export function rise(body: HTMLElement) {
  const less = calm();
  const duration = durationOf(less ? "--duration-reduced" : "--duration-content");
  const apart = less ? 0 : durationOf("--duration-stagger");
  const easing = token("--ease-panel-open") || "ease-out";
  piecesOf(body).forEach((piece, at) => {
    const from = less ? { opacity: 0, offset: 0 } : { opacity: 0, transform: "translateY(6px)", offset: 0 };
    piece.animate?.([from], { duration, delay: Math.min(at, ALONE - 1) * apart, easing, fill: "backwards" });
  });
}

/**
 * A picture of what a panel holds, taken before it changes; laid over what has come, it gives way
 * to it. Nothing to anyone: it cannot be reached, said, or found by its names.
 */
export function pictureOf(body: HTMLElement | null): (() => void) | null {
  if (!body?.animate) return null;
  const copy = body.cloneNode(true) as HTMLElement;
  for (const one of [copy, ...copy.querySelectorAll("[id], [name], [role], [aria-live]")]) {
    for (const attribute of ["id", "name", "role", "aria-live"]) one.removeAttribute(attribute);
  }
  // A canvas is copied without what is painted on it.
  const painted = copy.querySelectorAll("canvas");
  body.querySelectorAll("canvas").forEach((canvas, at) => {
    if (canvas.width && canvas.height) painted[at].getContext("2d")?.drawImage(canvas, 0, 0);
  });
  const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height, scrollTop } = body;
  return () => {
    const panel = body.parentElement;
    if (!panel) return;
    panel.querySelectorAll(":scope > [data-ghost]").forEach((earlier) => earlier.remove());
    copy.setAttribute("data-ghost", "");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    panel.append(copy);
    copy.scrollTop = scrollTop;
    const gone = () => copy.remove();
    // The old goes in the first half of the change.
    void copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: durationOf("--duration-content") / 2, fill: "forwards" }).finished.then(gone, gone);
  };
}
