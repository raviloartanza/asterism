"use client";

/*
 * The one filled gold tile of a group (DESIGN.md, Interface Components: Gold in the interface,
 * and Motion): it lies under the piece in use and glides over to the next, stretching a little on
 * the way; where no piece is in use it fades. A glide can be overtaken from where it stands.
 *
 * An `anchored` group, as the dock is, holds the middle of one edge still while what it holds
 * changes its size (`anchorOf`). There the tile goes from where it was seen, in the time the
 * plate takes to change, so that it never runs ahead of the plate's edge.
 */
import { useLayoutEffect, useRef } from "react";
import { durationOf, token } from "./duration";

/**
 * The point of a group that holds still as its size changes, as parts of its width and height:
 * the middle of its lower edge, or of its right edge where its pieces stand one above another,
 * as an upright dock's do (editor.css).
 */
export const anchorOf = (group: Element): [number, number] =>
  getComputedStyle(group).flexDirection === "column" ? [1, 0.5] : [0.5, 1];

/** What comes into a dock begins after this much of the dock's change (DESIGN.md, the dock). */
export const COMES = 0.25;

/** The pieces of the group stand after it, in it or further in. */
export function GoldTile({ anchored = false }: { anchored?: boolean }) {
  const tile = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => follow(tile.current!, anchored), [anchored]);
  return <span ref={tile} className="gold-tile" aria-hidden="true" />;
}

const IN_USE = '[aria-pressed="true"], input:checked';

function follow(tile: HTMLElement, anchored: boolean) {
  const group = tile.parentElement!;
  group.setAttribute("data-tiled", "");
  /** Where it lies, in the group; null while it is away. */
  let at: string | null = null;
  let spot = [0, 0];
  /** How large an anchored group was when last seen. */
  let size = [0, 0];

  /** `added`: what has just been put into the group, where that is why it is laid. */
  const lay = (glides: boolean, added: Node[] = []) => {
    // How far the point that holds still has gone from the group's corner since.
    const [ax, ay] = anchored ? anchorOf(group) : [0, 0];
    const [over, up] = size[0] ? [(group.offsetWidth - size[0]) * ax, (group.offsetHeight - size[1]) * ay] : [0, 0];
    if (anchored) size = [group.offsetWidth, group.offsetHeight];
    const anew = over !== 0 || up !== 0;
    const used = group.querySelector<HTMLElement>(IN_USE);
    const piece = used?.matches("input") ? used.closest<HTMLElement>(".piece") : used;
    if (!piece || !(piece.checkVisibility?.() ?? true)) {
      // What fades, fades where it was seen.
      if (at !== null && anew) tile.style.translate = `${spot[0] + over}px ${spot[1] + up}px`;
      at = null;
      tile.removeAttribute("data-on");
      return;
    }
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = piece;
    const place = `${left} ${top} ${width} ${height}`;
    if (place === at && !anew) return;
    // What is seen of it now, a glide under way included, is where the next one sets off.
    const seen = at === null ? null : tile.getBoundingClientRect();
    tile.getAnimations?.().forEach((running) => running.cancel());
    at = place;
    spot = [left, top];
    const to = `${left}px ${top}px`;
    // Laid out once, where it is going: the way there is its transform's alone.
    Object.assign(tile.style, { translate: to, width: `${width}px`, height: `${height}px` });
    tile.setAttribute("data-on", "");
    // A group in a folded panel is not seen to move: the tile is simply there when it is.
    const unseen = piece.checkVisibility?.({ visibilityProperty: true }) === false;
    // Nothing slides in a dock that lies after the page (dock.tsx).
    const still = anew && tile.closest("[data-flows]");
    if (!tile.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // Under a piece that has just come into a dock, no sooner there than the piece is: it would
    // show through what is still going.
    if (!seen && anchored && added.some((node) => node.contains(piece))) {
      tile.animate([{ opacity: 0 }, { opacity: 0, offset: COMES }, { opacity: 1 }], { duration: durationOf("--duration-panel-open") });
    }
    if (!seen || !glides || unseen || still) return;
    const now = tile.getBoundingClientRect();
    // From the middle and the size of what was seen: a tile is scaled about its own middle.
    // What was seen was measured after the group's corner had moved under it: that is added back.
    const dx = seen.left + over + seen.width / 2 - (now.left + now.width / 2);
    const dy = seen.top + up + seen.height / 2 - (now.top + now.height / 2);
    const [wide, high] = [seen.width && width ? seen.width / width : 1, seen.height && height ? seen.height / height : 1];
    // Stretched a little along its way, half of it behind.
    const [long, thin] = Math.abs(dx) >= Math.abs(dy) ? [1.12, 0.94] : [0.94, 1.12];
    tile.animate(
      [
        { translate: `${left + dx}px ${top + dy}px`, scale: `${wide} ${high}` },
        { scale: `${((1 + wide) / 2) * long} ${((1 + high) / 2) * thin}`, offset: 0.45 },
        { translate: to, scale: "1 1" },
      ],
      {
        duration: durationOf(anew ? "--duration-panel-open" : "--duration-glide"),
        easing: token(anew ? "--ease-panel-open" : "--ease-glide") || "ease-out",
      },
    );
  };

  const changes = new MutationObserver((records) => lay(true, records.flatMap((record) => [...record.addedNodes])));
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
