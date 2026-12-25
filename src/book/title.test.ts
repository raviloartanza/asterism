import { describe, expect, it } from "vitest";
import { cleanTitle, TITLE_MAX, titleLines } from "./title";

/** A measure with every letter as wide as the next: ten units each. */
const measure = (text: string) => text.length * 10;

describe("a title as it is kept", () => {
  it("has no space at its ends, and one between its words", () => {
    expect(cleanTitle("  A  diary\nof\tdays ")).toBe("A diary of days");
  });

  it("is sixty characters at the most", () => {
    expect(cleanTitle("x".repeat(80))).toHaveLength(TITLE_MAX);
    expect(TITLE_MAX).toBe(60);
  });

  it("is not cut in the middle of a character made of two halves", () => {
    const flowers = "🌸".repeat(61);
    expect(cleanTitle(flowers).isWellFormed()).toBe(true);
    expect(cleanTitle(flowers).length).toBeLessThanOrEqual(TITLE_MAX);
  });

  it("may be empty", () => {
    expect(cleanTitle("   ")).toBe("");
  });
});

describe("a title on its label", () => {
  it("takes no line when empty", () => {
    expect(titleLines("", measure, 100)).toEqual({ lines: [], scale: 1 });
  });

  it("breaks between words", () => {
    expect(titleLines("the long road home", measure, 100)).toEqual({ lines: ["the long", "road home"], scale: 1 });
  });

  it("breaks a word too wide for the label", () => {
    expect(titleLines("abcdefghijklmnop", measure, 100).lines).toEqual(["abcdefghij", "klmnop"]);
  });

  it("takes up to three lines and then a smaller size", () => {
    const title = "one two three four five six seven eight nine";
    const { lines, scale } = titleLines(title, measure, 100);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(scale).toBeLessThan(1);
    expect(lines.join(" ")).toBe(title);
    for (const line of lines) expect(measure(line) * scale).toBeLessThanOrEqual(100);
  });

  it("keeps every character of the longest title, however narrow the label", () => {
    const title = "w".repeat(TITLE_MAX);
    const { lines, scale } = titleLines(title, measure, 100);
    expect(lines.join("")).toBe(title);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(scale).toBeGreaterThan(0);
  });
});
