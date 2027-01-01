// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
  it("says what will be here, under an engraving that says nothing of its own", () => {
    const { container } = render(<EmptyState>Your stickers will be here. Cut one from a photo.</EmptyState>);
    expect(container.textContent).toBe("Your stickers will be here. Cut one from a photo.");
    expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img")).toBeNull();
  });
});
