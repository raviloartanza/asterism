import { describe, expect, it } from "vitest";
import { longestThatFits } from "./fit";

const upTo = (max: number) => (text: string) => text.length <= max;

describe("text that stops at the bottom of the page", () => {
  it("takes what was typed while it fits", () => {
    expect(longestThatFits("abc", "abcd", upTo(10))).toEqual({ text: "abcd", caret: 4 });
  });

  it("refuses the letter that does not", () => {
    expect(longestThatFits("abcde", "abcdef", upTo(5))).toEqual({ text: "abcde", caret: 5 });
  });

  it("takes as much of a paste as fits, in the middle of the text too", () => {
    expect(longestThatFits("abXY", "ab123456XY", upTo(7))).toEqual({ text: "ab123XY", caret: 5 });
  });

  it("never splits a character in two", () => {
    expect(longestThatFits("ab", "ab😀😀", upTo(5))).toEqual({ text: "ab😀", caret: 4 });
  });

  it("lets text be taken away, even while it still does not fit", () => {
    expect(longestThatFits("abcdefgh", "abcdefg", upTo(5))).toEqual({ text: "abcdefg", caret: 7 });
  });
});
