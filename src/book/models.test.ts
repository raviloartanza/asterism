import { describe, expect, it } from "vitest";
import { DESCRIPTIONS } from "./models";
import { FIRST_PAPER } from "./new";
import { BINDING } from "./open-book";
import { MODELS, PAGE_HEIGHT, PAGE_WIDTH } from "./types";

/** The board's reach from the spine, and its half height, in units of a page's width. */
const REACH = (BINDING.gutter + PAGE_WIDTH + BINDING.block + BINDING.cover) / PAGE_WIDTH;
const TOP = (PAGE_HEIGHT / 2 + BINDING.block + BINDING.cover) / PAGE_WIDTH;

describe("the models", () => {
  it("stand in the order of the table of DESIGN.md, Book Models", () => {
    expect(MODELS).toEqual(["linen", "leather", "flannel", "kraft", "marbled", "ring", "patchwork", "board"]);
  });

  it("each start on their own paper", () => {
    expect(MODELS.map((model) => FIRST_PAPER[model].kind)).toEqual(["plain", "lined", "dotted", "kraft", "plain", "squared", "gingham", "plain"]);
  });

  it.each(MODELS)("keeps %s's labels on its cover and its spine", (model) => {
    const { label, spine, thickness } = DESCRIPTIONS[model];
    const middle = BINDING.gutter / PAGE_WIDTH + 0.5 + (label.aside ?? 0);
    expect(middle - label.width / 2).toBeGreaterThan(0.1);
    expect(middle + label.width / 2).toBeLessThan(REACH - 0.05);
    expect(Math.abs(label.raised) + label.height / 2).toBeLessThan(TOP - 0.05);
    expect(Math.abs(spine.raised) + spine.length / 2).toBeLessThan(TOP - 0.05);
    // Thinner than this, and a spine on a phone is narrower than a finger.
    expect(thickness).toBeGreaterThanOrEqual(0.95);
  });

  it("gives each its own lettering", () => {
    expect(new Set(MODELS.map((model) => DESCRIPTIONS[model].lettering)).size).toBe(MODELS.length);
  });

  // The wire goes through the leaves beside the page, never across what is written on it.
  it("gives Ring's leaves a strip inside its channel to be punched in, and no other book one", () => {
    expect(DESCRIPTIONS.ring.punch).toBeGreaterThanOrEqual(20);
    expect(DESCRIPTIONS.ring.channel!).toBeGreaterThan(DESCRIPTIONS.ring.punch!);
    for (const model of MODELS) if (model !== "ring") expect([DESCRIPTIONS[model].punch, DESCRIPTIONS[model].channel]).toEqual([undefined, undefined]);
  });

  it("makes Patchwork's label a square", () => {
    const { label } = DESCRIPTIONS.patchwork;
    expect(label.width).toBeCloseTo(label.height, 5);
  });

  it("lays the oval bookplate on its side", () => {
    const { label } = DESCRIPTIONS.marbled;
    expect(label.width).toBeGreaterThan(label.height);
  });

  it("makes Board the heaviest, its strip of tape lying long", () => {
    const { label, thickness } = DESCRIPTIONS.board;
    expect(label.width).toBeGreaterThan(2 * label.height);
    expect(thickness).toBe(Math.max(...MODELS.map((model) => DESCRIPTIONS[model].thickness)));
  });

  it("stands the upright slip upright", () => {
    const { label } = DESCRIPTIONS.kraft;
    expect(label.height).toBeGreaterThan(label.width);
  });
});
