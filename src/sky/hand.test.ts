import { describe, expect, it } from "vitest";
import { aStirred, makeHand, WAKE, type Hand } from "./hand";

const into = aStirred();

/** What the hand does to the sky at `now`, open book or closed. */
const at = (hand: Hand, now: number, dim = 0) => {
  const moving = hand.read(now, dim, into);
  const light = Math.max(0, ...into.glow);
  const far = (list: Float32Array) =>
    Math.max(...Array.from({ length: WAKE }, (_, i) => Math.hypot(list[i * 4 + 2], list[i * 4 + 3])));
  return { moving, light, bend: far(into.wake), push: far(into.dust) };
};

/** A pointer drawn to the right at so many px a second, a move every 16 ms, from 0 to `until`. */
function draw(hand: Hand, speed: number, until: number) {
  for (let now = 0; now <= until; now += 16) hand.over(100 + (speed * now) / 1000, 200, now);
}

describe("the hand on the sky", () => {
  // DESIGN.md: reach 130 px.
  it("reaches 130 px round a pointer", () => {
    expect(aStirred().reach).toBe(130);
  });

  it("lights the trails where it passes and bends them the way it goes, up to 18 px with its speed", () => {
    const slow = makeHand();
    draw(slow, 200, 320);
    const fast = makeHand();
    draw(fast, 3000, 320);
    expect(at(slow, 320).light).toBeGreaterThan(0.7);
    expect(at(slow, 320).bend).toBeGreaterThan(1);
    expect(at(slow, 320).bend).toBeLessThan(at(fast, 320).bend);
    expect(at(fast, 320).bend).toBeLessThanOrEqual(18);
    expect(at(fast, 320).bend).toBeGreaterThan(13);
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
    // Still moving while the dust comes back, and then at rest.
    expect(at(hand, 2000).moving).toBe(false);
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
    expect(end).toMatchObject({ light: 0, bend: 0 });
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

  it("only brightens where the sky is to be calm: nothing is bent or pushed, and the light stays", () => {
    const hand = makeHand();
    hand.rest(true);
    draw(hand, 1500, 320);
    const seen = at(hand, 1500);
    expect(seen.bend).toBe(0);
    expect(seen.push).toBe(0);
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

  // DESIGN.md: dust pushed up to 44 px and turned, back in 1,600 ms.
  it("pushes the dust farther than it bends the trails, up to 44 px, and lets it come back slowly", () => {
    const hand = makeHand();
    draw(hand, 3000, 320);
    expect(at(hand, 320).push).toBeGreaterThan(30);
    expect(at(hand, 320).push).toBeLessThanOrEqual(44);
    hand.off(320);
    // The trails are back, and the dust is still on its way.
    const later = at(hand, 320 + 1000);
    expect(later.bend).toBe(0);
    expect(later.push).toBeGreaterThan(0);
    expect(later.moving).toBe(true);
    expect(at(hand, 320 + 1620)).toMatchObject({ moving: false, push: 0 });
  });

  // DESIGN.md, Clouds that are blown at: back in 1,200 ms.
  it("lets the clouds of the day come back sooner than the dust of the night", () => {
    const hand = makeHand();
    draw(hand, 3000, 320);
    hand.off(320);
    const noon = (now: number) => (hand.read(now, 0, into, true), Math.max(...into.dust.filter((_, i) => i % 4 === 2)));
    expect(noon(320 + 900)).toBeGreaterThan(0);
    expect(noon(320 + 1220)).toBe(0);
    expect(at(hand, 320 + 1220).push).toBeGreaterThan(0);
  });

  it("forgets everything when told to", () => {
    const hand = makeHand();
    draw(hand, 900, 320);
    hand.clear();
    expect(at(hand, 330)).toMatchObject({ moving: false, light: 0, bend: 0, push: 0 });
  });
});
