/**
 * The room without graphics (PRD NFR-09): the same sheets, cut from the same drawing and seen
 * from the front, in flat card with their pale edges and the shadows they throw on each other.
 * The paints are the tokens', so it turns with the theme mode by itself.
 */
import type { CSSProperties } from "react";
import type { Card, Hinge, Room, ViewSize } from "@/scene";
import type { Kit } from "./use-room";
import type { Places } from "./shelf";

/**
 * How far down a step toward the viewer shows, as from a little above: the floor is seen at
 * this slant, and what stands on it stands that much lower the nearer it is.
 */
const DEPTH = 0.26;
const SHELF_FRONT = 92;

/** The drawing's box that the flat room fits into the view, in drawing units. */
function boxOf({ framing }: Room) {
  const { left, right, bottom, top } = framing.box;
  return { x: left * 100, y: -top * 100, width: (right - left) * 100, height: (top - bottom) * 100 };
}

/** Where the flat room puts a point of the drawing on the screen. */
export function flatProjection(kit: Kit, size: ViewSize) {
  const room = kit.drawRoom(kit.framingFor(size));
  const box = boxOf(room);
  const scale = Math.min(size.width / box.width, size.height / box.height);
  const x = (value: number) => (value - box.x) * scale + (size.width - box.width * scale) / 2;
  const y = (value: number) => (value - box.y) * scale + (size.height - box.height * scale) / 2;
  /** Where a height of the shelf shows: all of it stands at its front. */
  const shelfY = (value: number) => y(value + SHELF_FRONT * DEPTH);
  return { room, scale, x, y, shelfY };
}

export function flatPlaces(kit: Kit, size: ViewSize): Places {
  const { room, scale, x, y } = flatProjection(kit, size);
  const [, tagY, tagZ] = room.anchors.tags[0];
  return { tags: { x: x(0), y: y(tagY + tagZ * DEPTH), width: room.framing.shelf * scale } };
}

/**
 * The depth a sheet stands at. The shelf is one box: all of it stands at its front, or its
 * boards, which lie farther back, would show over its crest.
 */
function stands(card: Card, room: Room) {
  for (let name: string | undefined = card.hinge; name; name = room.hinges[name].parent) {
    if (name === "shelf") return SHELF_FRONT;
  }
  return card.z;
}

/** What a hinge does to its sheets at rest, as far as a front view can show it. */
function standing(card: Card, room: Room): string {
  const moves: string[] = [];
  const squeeze = (x: number, angle: number) => `translate(${x} 0) scale(${Math.cos(angle)} 1) translate(${-x} 0)`;
  let hinge: Hinge | undefined = room.hinges[card.hinge];
  if (hinge.axis === "y" && hinge.rest) moves.push(squeeze(hinge.at[0], hinge.rest));
  if (card.turn) moves.push(squeeze(card.turn.x, card.turn.angle));
  if (card.plane === "floor") moves.push(`matrix(1 0 0 ${DEPTH} 0 0)`);
  else if (card.z > 0) moves.unshift(`translate(0 ${stands(card, room) * DEPTH})`);
  while (hinge?.parent) {
    hinge = room.hinges[hinge.parent];
    if (hinge.axis === "y" && hinge.rest) moves.unshift(squeeze(hinge.at[0], hinge.rest));
  }
  return moves.join(" ");
}

export function FlatRoom({ kit, size }: { kit: Kit; size: ViewSize }) {
  const room = kit.drawRoom(kit.framingFor(size));
  const box = boxOf(room);
  // Painter's order: the floor and what lies on it, then everything that stands, back to front.
  const order = (card: Card) => (card.plane === "floor" ? card.z - 10_000 : card.z + (card.plane === "side" ? -SHELF_FRONT : 0));
  const cards = room.cards.filter((card) => card.plane !== "side").sort((a, b) => order(a) - order(b));

  return (
    <div className="flat-room" aria-hidden="true">
      <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <radialGradient id="flat-halo">
            <stop offset="0" style={{ stopColor: "var(--color-lamplight)", stopOpacity: 0.55 }} />
            <stop offset="1" style={{ stopColor: "var(--color-lamplight)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        {cards.map((card, i) => {
          const d = `${card.d} ${card.holes ?? ""}`;
          const rule = card.holes ? "evenodd" : "nonzero";
          const hinge = room.hinges[card.hinge];
          return (
            <g
              key={i}
              transform={standing(card, room)}
              className={hinge.byNight ? "day-only" : hinge.byDay ? "night-only" : undefined}
              style={{ "--paint": `var(--color-card-${card.paint})` } as CSSProperties}
            >
              {card.t >= 1 && card.z > -5 && <path d={d} fillRule={rule} className="flat-cast" />}
              <path d={d} fillRule={rule} className={card.glow ? "flat-card flat-glow" : "flat-card"} />
            </g>
          );
        })}
        {room.halos.map((halo) => (
          <circle key={halo.hinge} className="night-only" cx={halo.x} cy={halo.y + Math.max(0, halo.z) * DEPTH} r={halo.size / 2} fill="url(#flat-halo)" opacity={halo.strength} />
        ))}
      </svg>
      <div className="flat-grain" />
    </div>
  );
}
