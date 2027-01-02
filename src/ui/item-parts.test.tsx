// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ItemParts } from "./item-parts";
import { OFFERS, type ItemActions } from "./offers";

/** As much of an item's actions as the parts of a picture read. */
const actions = (kind: "photo" | "sticker") =>
  ({
    item: { kind, id: "one", x: 540, y: 720, width: 400, height: 300, tilt: 0, mount: "border", crop: { x: 0, y: 0, width: 400, height: 300 }, seed: 1, photo: "p", description: "" },
    name: "Bird",
    kept: true,
    first: true,
    last: true,
    paper: { kind: "plain", tone: "white" },
    ...Object.fromEntries(
      ["crop", "cut", "replace", "describe", "rename", "keep", "mount", "size", "step", "set", "order", "duplicate", "remove"].map(
        (name) => [name, vi.fn()],
      ),
    ),
  }) as unknown as ItemActions;

afterEach(cleanup);

describe("The parts of a panel", () => {
  // The panel stands under its item's name already (DESIGN.md, Layout: the properties panel).
  it.each(["photo", "sticker"] as const)("say the panel's own name no second time: %s", (kind) => {
    render(<ItemParts kind={kind} actions={actions(kind)} />);
    expect(screen.queryByRole("heading", { name: OFFERS[kind].name })).toBeNull();
    expect(screen.queryByRole("region", { name: OFFERS[kind].name })).toBeNull();
    expect(screen.getByRole("heading", { name: "Place" })).toBeDefined();
  });
});
