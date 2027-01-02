// @vitest-environment jsdom
// Which panels of the open book stand (DESIGN.md, Layout and Spacing: How many at once).
import { afterEach, describe, expect, it } from "vitest";
import { atSection, keep, panelsOf, recall, withProperties, within, type Shown } from "./regions";

const wide = { width: 1440, height: 900, dpr: 1 };
const narrow = { width: 1100, height: 800, dpr: 1 };
const phone = { width: 390, height: 844, dpr: 3 };
const lying = { width: 1440, height: 480, dpr: 1 };
const both: Shown = { section: "photos", properties: true, last: "right" };

afterEach(() => localStorage.clear());

describe("the first opening", () => {
  it("has the left panel open at Stickers from 1280 px, and folded below", () => {
    expect(recall(wide)).toMatchObject({ section: "stickers", properties: false });
    for (const viewport of [narrow, phone, lying]) expect(recall(viewport)).toMatchObject({ section: null, properties: false });
  });

  it("starts afresh from what cannot be read", () => {
    localStorage.setItem("asterism.panels", "{not json");
    expect(recall(wide).section).toBe("stickers");
    localStorage.setItem("asterism.panels", JSON.stringify({ section: "drawer", properties: "yes" }));
    expect(recall(wide)).toMatchObject({ section: null, properties: false });
  });
});

describe("what is remembered", () => {
  it("comes back as it was left, both panels too", () => {
    keep(both);
    expect(recall(wide)).toEqual(both);
    keep({ section: null, properties: false, last: "left" });
    expect(recall(wide)).toMatchObject({ section: null, properties: false });
  });

  it("knows Styles, which a phone has no panel for", () => {
    keep({ section: "styles", properties: false, last: "left" });
    expect(recall(wide).section).toBe("styles");
    expect(recall(lying).section).toBe("styles");
    expect(recall(phone).section).toBeNull();
  });

  it("stands one alone where both cannot: the one opened last", () => {
    keep(both);
    expect(recall(narrow)).toMatchObject({ section: null, properties: true });
    expect(within({ ...both, last: "left" }, narrow)).toMatchObject({ section: "photos", properties: false });
    expect(within(both, wide)).toEqual(both);
  });
});

describe("opening and folding", () => {
  const closed: Shown = { section: null, properties: false, last: "left" };

  it("stands both from 1280 px", () => {
    const left = atSection(closed, "paper", wide);
    expect(withProperties(left, true, wide)).toMatchObject({ section: "paper", properties: true });
  });

  it("folds the other below that", () => {
    const right = withProperties(atSection(closed, "paper", narrow), true, narrow);
    expect(right).toMatchObject({ section: null, properties: true });
    expect(atSection(right, "pages", narrow)).toMatchObject({ section: "pages", properties: false });
  });

  it("folds one without opening the other", () => {
    expect(atSection(withProperties(closed, true, narrow), null, narrow)).toMatchObject({ section: null, properties: true });
    expect(withProperties(atSection(closed, "paper", narrow), false, narrow)).toMatchObject({ section: "paper", properties: false });
  });

  it("is told to the layout as the two sides", () => {
    expect(panelsOf(both)).toEqual({ left: true, right: true });
    expect(panelsOf(null)).toEqual({ left: false, right: false });
  });
});
