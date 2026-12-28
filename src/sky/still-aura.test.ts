// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { auraStrength } from "./aura";
import { standAura } from "./still-aura";

function sky() {
  const host = document.createElement("div");
  host.innerHTML = '<div class="sky-aura"></div>';
  return host;
}

/** The streamers as they stand at `strength`: where each is centred, how long and wide, how
    strongly it shows, and of which colour it is. */
function streamers(strength: number, host = sky()) {
  standAura(host, strength);
  return Array.from(host.querySelectorAll(".sky-aura ellipse"), (drawn) => {
    const [x, y] = /translate\((\S+) (\S+)\)/.exec(drawn.getAttribute("transform")!)!.slice(1).map(Number);
    return {
      x,
      y,
      long: Number(drawn.getAttribute("rx")),
      wide: Number(drawn.getAttribute("ry")),
      seen: Number(drawn.getAttribute("opacity")),
      of: drawn.getAttribute("fill"),
    };
  });
}

/** How far the longest ends from the book's middle, in book heights. */
const reach = (all: ReturnType<typeof streamers>) => Math.max(...all.map(({ x, y, long }) => Math.hypot(x, y) + long));

describe("the still aura's streamers", () => {
  it("are none where no page was filled, and drawn anew, not added to, as the book fills", () => {
    const host = sky();
    expect(streamers(0, host)).toEqual([]);
    expect(host.querySelector(".sky-aura")!.childElementCount).toBe(0);
    streamers(auraStrength(12), host);
    streamers(auraStrength(30), host);
    expect(host.querySelectorAll(".sky-aura > svg")).toHaveLength(1);
    streamers(0, host);
    expect(host.querySelector(".sky-aura")!.childElementCount).toBe(0);
  });

  it("are more and reach farther the fuller the book, and stay within half its height of it", () => {
    const [few, some, all] = [1, 12, 60].map((pages) => streamers(auraStrength(pages)));
    expect(some.length).toBeGreaterThan(few.length);
    expect(all.length).toBeGreaterThan(some.length);
    expect(reach(some)).toBeGreaterThan(reach(few));
    expect(reach(all)).toBeGreaterThan(reach(some));
    // The box they are drawn in reaches half the book's height past it (sky.css).
    for (const { x, y, long } of all) {
      expect(Math.abs(x) + long * 0.3).toBeLessThan(0.87);
      expect(Math.abs(y) + long * 0.3).toBeLessThan(1);
    }
  });

  it("have a crown of star blue only where the book is full", () => {
    const crown = (pages: number) => streamers(auraStrength(pages)).filter(({ of }) => of === "url(#aura-far)").length;
    expect(crown(1)).toBe(0);
    expect(crown(4)).toBe(0);
    expect(crown(60)).toBeGreaterThan(6);
  });

  it("stand in no even wheel, and in the same places every time", () => {
    const all = streamers(auraStrength(60)).filter(({ of }) => of !== "url(#aura-far)");
    const turns = all.map(({ x, y }) => Math.atan2(y, x)).sort((a, b) => a - b);
    const gaps = turns.slice(1).map((turn, at) => turn - turns[at]);
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(3);
    expect(new Set(all.map(({ long }) => long)).size).toBeGreaterThan(all.length / 2);
    expect(streamers(auraStrength(60))).toEqual(streamers(auraStrength(60)));
  });

  it("do not jump where one is added: each keeps its place, and the new one comes faint", () => {
    for (let pages = 1; pages < 60; pages++) {
      const [before, after] = [pages, pages + 1].map((at) => streamers(auraStrength(at)).filter(({ of }) => of !== "url(#aura-far)"));
      expect(after.length).toBeGreaterThanOrEqual(before.length);
      before.forEach((streamer, at) => {
        expect(Math.hypot(after[at].x - streamer.x, after[at].y - streamer.y)).toBeLessThan(0.08);
      });
    }
    const near = (strength: number) => streamers(strength).filter(({ of }) => of !== "url(#aura-far)");
    const [one, another] = [near(0.5), near(0.501)];
    for (const added of another.slice(one.length)) expect(added.seen).toBeLessThan(0.1);
  });
});
