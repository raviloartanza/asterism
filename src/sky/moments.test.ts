import { describe, expect, it } from "vitest";
import { STRANGERS_LAST } from "./flight";
import { HALO, MOMENT_LASTS, momentAt, momentKind, momentLevel, SHAFTS, SHOWER, STRANGERS } from "./moments";

const MANY = [...Array(2000).keys()];

describe("the moments of the day", () => {
  it.each([
    ["a pointer's screen", false, 15, 25],
    ["a touch screen", true, 20, 35],
  ])("come one after another on %s", (_, touch, least, most) => {
    const gaps = MANY.map((k) => momentAt(k + 1, touch) - momentAt(k, touch));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(least);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(most);
    // Never at one fixed beat.
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan((most - least) / 2);
    expect(momentAt(0, touch)).toBeGreaterThan(5);
    expect(momentAt(0, touch)).toBeLessThan(most);
  });

  it("are never two at once: each is over before the next can come", () => {
    expect(Math.max(...MOMENT_LASTS)).toBeLessThan(15);
    expect(MOMENT_LASTS[STRANGERS]).toBe(STRANGERS_LAST);
  });

  it("are all four, none twice in a row, and none of them long away", () => {
    const kinds = MANY.map(momentKind);
    expect(kinds.filter((kind, k) => k > 0 && kind === kinds[k - 1])).toEqual([]);
    for (let k = 0; k + 8 < kinds.length; k++) expect(new Set(kinds.slice(k, k + 8)).size).toBe(4);
    // Not in one order for ever.
    expect(new Set(MANY.slice(0, 200).map((k) => kinds.slice(k * 4, k * 4 + 4).join(""))).size).toBeGreaterThan(6);
    expect(MANY.map(momentKind)).toEqual(kinds);
  });

  it.each([
    ["the shafts of sun", SHAFTS, 2.5, 3],
    ["the sunshower", SHOWER, 1.5, 1.5],
    ["the halo", HALO, 3, 4],
  ])("come and go softly: %s", (_, kind, comes, goes) => {
    const lasts = MOMENT_LASTS[kind];
    expect(momentLevel(kind, 0)).toBe(0);
    expect(momentLevel(kind, comes / 2)).toBeCloseTo(0.5);
    expect(momentLevel(kind, comes)).toBe(1);
    expect(momentLevel(kind, lasts - goes)).toBe(1);
    expect(momentLevel(kind, lasts - goes / 2)).toBeCloseTo(0.5);
    expect(momentLevel(kind, lasts)).toBe(0);
    expect(momentLevel(kind, lasts + 5)).toBe(0);
    expect(momentLevel(kind, -1)).toBe(0);
  });
});
