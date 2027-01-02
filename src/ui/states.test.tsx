// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as icons from "./icons/editor-meanings";
import { EmptyState, ErrorState } from "./states";

afterEach(cleanup);

describe("where something went wrong", () => {
  it("says what happened, once, with the one action that helps", () => {
    const retry = vi.fn();
    render(<ErrorState action={{ label: "Try again", onPress: retry }}>This didn&apos;t load.</ErrorState>);
    expect(screen.getByRole("alert").textContent).toBe("This didn't load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe("where there is nothing yet", () => {
  it("says what will be here, under one large icon that says nothing of its own", () => {
    const { container } = render(<EmptyState icon={icons.stickers}>Your stickers will be here. Cut one from a photo.</EmptyState>);
    expect(container.textContent).toBe("Your stickers will be here. Cut one from a photo.");
    expect(container.querySelectorAll("svg")).toHaveLength(1);
    expect(container.querySelector("svg.state-sign")!.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img")).toBeNull();
  });
});
