// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShelfBooks } from "./shelf-books";
import type { Niche, Spot } from "./shelf-layout";

const painting = vi.hoisted(() => ({ now: 0, most: 0, done: 0 }));
vi.mock("./labels", () => ({
  paintLabels: async () => {
    painting.most = Math.max(painting.most, ++painting.now);
    await new Promise((resume) => setTimeout(resume));
    painting.now--;
    painting.done++;
    return { spine: { toDataURL: () => "data:image/png;base64," } };
  },
}));

afterEach(cleanup);

const niche = (row: 0 | 1): Niche => ({ row, left: 0, right: 500, top: 0, bottom: 100, slides: 0, perUnit: 1 });
const spot = (place: number): Spot => ({
  key: `book-${place}`,
  model: "linen",
  title: `Book ${place}`,
  row: 1,
  place,
  stand: { x: 0, y: 0, z: 0, thickness: 1, lean: 0 },
  rect: { x: place * 20, y: 0, width: 18, height: 100 },
  across: 40,
});

describe("the flat shelf of many books", () => {
  it("paints their labels one book at a time, so that no number of them holds the page up", async () => {
    const spots = Array.from({ length: 12 }, (_, place) => spot(place));
    const nothing = () => {};
    const view = render(
      <ShelfBooks
        spots={spots}
        niches={[niche(0), niche(1)]}
        flat
        leaning={null}
        away={null}
        wanted={null}
        onFocused={nothing}
        onLean={nothing}
        onPress={nothing}
        onSlide={nothing}
      />,
    );
    await waitFor(() => expect(view.container.querySelectorAll(".flat-spine img")).toHaveLength(12));
    expect(painting.done).toBe(12);
    expect(painting.most).toBe(1);
  });
});
