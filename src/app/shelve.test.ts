import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELS } from "@/book/types";
import { newBook } from "@/book/new";
import type { RoomScene } from "@/scene";
import { shelve } from "./shelve";

const events: string[] = [];
vi.mock("./labels", () => ({
  paintLabels: async () => {
    events.push("paint");
    return { spine: {}, cover: {} };
  },
}));

afterEach(() => vi.unstubAllGlobals());

describe("putting the books on the shelf", () => {
  it("lets the page breathe between one book's painting and the next", async () => {
    vi.stubGlobal("createImageBitmap", async () => ({}));
    let shelving = true;
    const breathe = () => {
      events.push("breath");
      if (shelving) setTimeout(breathe);
    };
    setTimeout(breathe);
    const room = { shelve: vi.fn(async () => {}) };
    let made = 0;
    const books = Array.from({ length: 3 }, () => newBook({ model: "linen", title: "Notes", makeId: () => `mine-${made++}`, now: 0 }));

    await shelve(room as unknown as RoomScene, books, null, () => 0.1);
    shelving = false;

    expect(events.filter((event) => event === "paint")).toHaveLength(MODELS.length + books.length);
    expect(events.join(" ")).not.toContain("paint paint");
    expect(room.shelve).toHaveBeenCalledOnce();
  });
});
