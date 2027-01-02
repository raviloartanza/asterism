"use client";

/*
 * The one filled gold tile of a group (DESIGN.md, Interface Components: Gold in the interface,
 * and Motion): it lies under the piece in use and glides over to the next, stretching a little on
 * the way; where no piece is in use it fades. A glide can be overtaken from where it stands.
 */
import { useLayoutEffect, useRef } from "react";
import { durationOf, token } from "./duration";

/** The pieces of the group stand after it, in it or further in. */
export function GoldTile() {
  const tile = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => follow(tile.current!), []);
  return <span ref={tile} className="gold-tile" aria-hidden="true" />;
}

const IN_USE = '[aria-pressed="true"], input:checked';

function follow(tile: HTMLElement) {
  const group = tile.parentElement!;
  group.setAttribute("data-tiled", "");
  /** Where it lies, in the group; null while it is away. */
  let at: string | null = null;

  const lay = (glides: boolean) => {
    const used = group.querySelector<HTMLElement>(IN_USE);
    const piece = used?.matches("input") ? used.closest<HTMLElement>(".piece") : used;
    if (!piece || !(piece.checkVisibility?.() ?? true)) {
      at = null;
      tile.removeAttribute("data-on");
      return;
    }
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = piece;
    const to = { translate: `${left}px ${top}px`, width: `${width}px`, height: `${height}px` };
    const place = Object.values(to).join(" ");
    if (place === at) return;
    // What is seen of it now, a glide under way included, is where the next one sets off.
    const seen = at === null ? null : tile.getBoundingClientRect();
    tile.getAnimations?.().forEach((running) => running.cancel());
    at = place;
    Object.assign(tile.style, to);
    tile.setAttribute("data-on", "");
    if (!seen || !glides || !tile.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const now = tile.getBoundingClientRect();
    const [dx, dy] = [seen.left - now.left, seen.top - now.top];
    const from = { translate: `${left + dx}px ${top + dy}px`, width: `${seen.width || width}px`, height: `${seen.height || height}px` };
    const across = Math.abs(dx) >= Math.abs(dy);
    tile.animate([from, { scale: across ? "1.12 0.94" : "0.94 1.12", offset: 0.45 }, { ...to, scale: "1 1" }], {
      duration: durationOf("--duration-glide"),
      easing: token("--ease-glide") || "ease-out",
    });
  };

  const changes = new MutationObserver(() => lay(true));
  changes.observe(group, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-pressed", "hidden", "data-state"],
  });
  const chosen = () => lay(true);
  group.addEventListener("change", chosen);
  const sizes = window.ResizeObserver ? new ResizeObserver(() => lay(false)) : null;
  sizes?.observe(group);
  // It tells of the group before the first frame: asking now would lay the page out once more.
  if (!sizes) lay(false);
  return () => {
    changes.disconnect();
    sizes?.disconnect();
    group.removeEventListener("change", chosen);
  };
}
