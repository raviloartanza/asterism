import { describe, expect, it } from "vitest";
import { cleanTitle, spineLines, TITLE_MAX, titleLines, titleShown } from "./title";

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

  it("may be empty, and is then listed as Untitled", () => {
    expect(cleanTitle("   ")).toBe("");
    expect(titleShown("")).toBe("Untitled");
    expect(titleShown("Days")).toBe("Days");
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

describe("a title along a spine", () => {
  it("stands at its full size where two lines hold it", () => {
    expect(spineLines("the long road home", measure, 100)).toEqual({ lines: ["the long", "road home"], scale: 1 });
  });

  it("is set smaller before any of it is cut", () => {
    const { lines, scale } = spineLines("Summer by the sea", measure, 80);
    expect(lines.join(" ")).toBe("Summer by the sea");
    expect(lines.length).toBeLessThanOrEqual(2);
    expect(scale).toBeLessThan(1);
    for (const line of lines) expect(measure(line) * scale).toBeLessThanOrEqual(80);
  });

  it("is cut short, with a mark, where even the smallest size cannot hold it", () => {
    const { lines, scale } = spineLines("one two three four five six seven eight nine ten", measure, 100);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("\u2026")).toBe(true);
    expect(scale).toBeGreaterThan(0.6);
    for (const line of lines) expect(measure(line) * scale).toBeLessThanOrEqual(100);
  });

  it("goes down to the smallest size itself before it cuts, and stops there", () => {
    // Held by two lines only at the smallest share or under it: no step of the way there holds it.
    const { lines, scale } = spineLines("A walk along the sea", measure, 80, 0.66);
    expect(scale).toBe(0.66);
    expect(lines.length).toBeLessThanOrEqual(2);
  });

  it("is set smaller before a word of it is broken in two", () => {
    // Broken at full size it would take two lines, and pass for held.
    const { lines, scale } = spineLines("Grandmother sings", measure, 90);
    expect(lines).toEqual(["Grandmother", "sings"]);
    expect(scale).toBeLessThan(1);
    expect(measure("Grandmother") * scale).toBeLessThanOrEqual(90);
  });

  it("takes no line when empty", () => {
    expect(spineLines("", measure, 100).lines).toEqual([]);
  });
});
