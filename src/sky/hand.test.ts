import { describe, expect, it } from "vitest";
import { aStirred, makeHand, RINGS, WAKE, type Hand } from "./hand";

const into = aStirred();

/** What the hand does to the sky at `now`, open book or closed. */
const at = (hand: Hand, now: number, dim = 0) => {
  const moving = hand.read(now, dim, into);
  const light = Math.max(0, ...into.glow);
  let bend = 0;
  for (let i = 0; i < WAKE; i++) bend = Math.max(bend, Math.hypot(into.wake[i * 4 + 2], into.wake[i * 4 + 3]));
  const rings = [...Array(RINGS).keys()]
    .map((i) => ({ x: into.rings[i * 4], y: into.rings[i * 4 + 1], radius: into.rings[i * 4 + 2], strength: into.rings[i * 4 + 3] }))
    .filter((ring) => ring.strength > 0);
  return { moving, light, bend, rings };
};

/** A pointer drawn to the right at so many px a second, a move every 16 ms, from 0 to `until`. */
function draw(hand: Hand, speed: number, until: number) {
  for (let now = 0; now <= until; now += 16) hand.over(100 + (speed * now) / 1000, 200, now);
}

describe("the hand on the sky", () => {
  it("lights the trails where it passes and bends them the way it goes, up to 24 px with its speed", () => {
    const slow = makeHand();
    draw(slow, 200, 320);
    const fast = makeHand();
    draw(fast, 3000, 320);
    expect(at(slow, 320).light).toBeGreaterThan(0.7);
    expect(at(slow, 320).bend).toBeGreaterThan(1);
    expect(at(slow, 320).bend).toBeLessThan(at(fast, 320).bend);
    expect(at(fast, 320).bend).toBeLessThanOrEqual(24);
    expect(at(fast, 320).bend).toBeGreaterThan(18);
    // The bend goes the way of the pointer: to the right.
    at(fast, 320);
    for (let i = 0; i < WAKE; i++) expect(into.wake[i * 4 + 2]).toBeGreaterThanOrEqual(0);
  });

  // DESIGN.md: light up to the full at the middle, which is where the pointer is.
  it("is brightest at the pointer while it moves, and eases to the soft light of rest", () => {
    const hand = makeHand();
    draw(hand, 900, 320);
    at(hand, 320);
    expect(into.glow[0]).toBeGreaterThan(0.9);
    at(hand, 620);
    expect(into.glow[0]).toBeGreaterThan(0.4);
    expect(at(hand, 620).moving).toBe(true);
    at(hand, 1300);
    expect(into.glow[0]).toBeCloseTo(0.35, 2);
    expect(at(hand, 1300).moving).toBe(false);
  });

  it("leaves a wake, not one spot: places along the way it came", () => {
    const hand = makeHand();
    draw(hand, 900, 320);
    at(hand, 320);
    const places = [...Array(WAKE).keys()].filter((i) => into.glow[i] > 0.05).map((i) => into.wake[i * 4]);
    expect(places.length).toBeGreaterThan(5);
    expect(Math.max(...places) - Math.min(...places)).toBeGreaterThan(120);
  });

  it("eases back in 900 ms with a long soft end", () => {
    const hand = makeHand();
    draw(hand, 900, 320);
    hand.off(320);
    const start = at(hand, 340).bend;
    expect(at(hand, 320 + 450).bend).toBeLessThan(start * 0.25);
    expect(at(hand, 320 + 700).bend).toBeGreaterThan(0);
    const end = at(hand, 320 + 920);
    expect(end).toMatchObject({ moving: false, light: 0, bend: 0 });
  });

  it("keeps a soft light under a pointer that rests, bends nothing, and is then still", () => {
    const hand = makeHand();
    hand.over(300, 300, 0);
    hand.over(300, 300, 16);
    const rested = at(hand, 1500);
    expect(rested.light).toBeGreaterThan(0.2);
    expect(rested.light).toBeLessThan(0.5);
    expect(rested.bend).toBe(0);
    expect(rested.moving).toBe(false);
  });

  it("only brightens where the sky is to be calm: no bend, no ring, and a light that stays", () => {
    const hand = makeHand();
    hand.rest(true);
    draw(hand, 1500, 320);
    hand.ripple(200, 200, 320, 1000);
    const seen = at(hand, 1500);
    expect(seen.bend).toBe(0);
    expect(seen.rings).toEqual([]);
    expect(seen.light).toBeGreaterThan(0.6);
    expect(seen.moving).toBe(false);
  });

  it("gives half the light and a third of the bend beside the open book", () => {
    const hand = makeHand();
    draw(hand, 1500, 320);
    const closed = at(hand, 320);
    const open = at(hand, 320, 1);
    expect(open.light).toBeCloseTo(closed.light / 2, 2);
    expect(open.bend).toBeCloseTo(closed.bend / 3, 1);
  });

  it("sends a ring out at 900 px a second until it has passed the farthest corner", () => {
    const hand = makeHand();
    hand.ripple(10, 20, 0, 1000);
    const [ring] = at(hand, 500).rings;
    expect(ring).toMatchObject({ x: 10, y: 20 });
    expect(ring.radius).toBeCloseTo(450, 0);
    expect(at(hand, 1100).rings).toHaveLength(1);
    expect(at(hand, 1300)).toMatchObject({ moving: false, rings: [] });
  });

  it("has three rings at most: a fourth takes the oldest one's place", () => {
    const hand = makeHand();
    for (const now of [0, 100, 200, 300]) hand.ripple(now, 0, now, 2000);
    expect(at(hand, 400).rings.map((ring) => ring.x).sort((a, b) => a - b)).toEqual([100, 200, 300]);
  });

  it("forgets everything when told to", () => {
    const hand = makeHand();
    draw(hand, 900, 320);
    hand.ripple(10, 20, 320, 1000);
    hand.clear();
    expect(at(hand, 330)).toMatchObject({ moving: false, light: 0, bend: 0, rings: [] });
  });
});
