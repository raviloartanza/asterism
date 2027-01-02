// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StickerActions } from "./offers";
import { StickerPart } from "./sticker-part";

const actions = (kept: boolean) =>
  ({ name: "Bird", kept, rename: vi.fn(), keep: vi.fn() }) as unknown as StickerActions;

afterEach(cleanup);

describe("Sticker, in the panel", () => {
  it("renames the cut-out as it is typed, all one step to take back until the field is left", () => {
    const made = actions(true);
    render(<StickerPart actions={made} />);
    const field = screen.getByRole("textbox", { name: "Name" });
    fireEvent.change(field, { target: { value: "Bir" } });
    fireEvent.change(field, { target: { value: "Birdy" } });
    const [first, second] = vi.mocked(made.rename).mock.calls;
    expect(first[0]).toBe("Bir");
    expect(second[1]).toBe(first[1]);
    fireEvent.blur(field);
    fireEvent.change(field, { target: { value: "Heron" } });
    expect(vi.mocked(made.rename).mock.calls[2][1]).not.toBe(first[1]);
  });

  it("says whether My stickers keeps it, and changes that at a press", () => {
    const made = actions(true);
    render(<StickerPart actions={made} />);
    const keep = screen.getByRole("button", { name: "Keep in My stickers" });
    expect(keep.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(keep);
    expect(made.keep).toHaveBeenCalledWith(false);
  });
});
