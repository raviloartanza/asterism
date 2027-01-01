// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";
import GlobalError from "./global-error";
import NotFound from "./not-found";

const sky = vi.hoisted(() => ({ dispose: vi.fn() }));
const createSky = vi.hoisted(() => vi.fn(() => sky));
vi.mock("@/sky/sky", () => ({ createSky }));
vi.mock("next/font/google", () => {
  const face = () => ({ variable: "face" });
  return { IM_Fell_Double_Pica: face, IM_Fell_English: face, Instrument_Sans: face };
});

afterEach(cleanup);
const dock = () => within(screen.getByRole("region", { name: "Dock" }));

/** The sky and the closed book stay, the sentence under the book, the way on in the dock. */
describe("where the page itself cannot be", () => {
  it("says the page stopped working, and offers to load it again", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    const { container } = render(<ErrorPage />);
    expect(screen.getByRole("alert").textContent).toBe("This page stopped working. Nothing was deleted.");
    expect(container.querySelector(".sky")).not.toBeNull();
    expect(container.querySelector(".closed-book")!.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(dock().getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledOnce();
    expect(dock().getByRole("link", { name: "Report a problem" })).toBeDefined();
    vi.unstubAllGlobals();
  });

  it("says there is no page at an address that has none, and leads back to the book", () => {
    render(<NotFound />);
    expect(screen.getByRole("alert").textContent).toBe("There's no page here.");
    expect(dock().getByRole("link", { name: "Back to your book" }).getAttribute("href")).toBe("/");
  });

  it("keeps the sky alive, and stands where the sky is what failed", () => {
    const { unmount } = render(<NotFound />);
    expect(createSky).toHaveBeenCalled();
    unmount();
    expect(sky.dispose).toHaveBeenCalled();
    createSky.mockImplementationOnce(() => {
      throw new Error("no canvas");
    });
    render(<NotFound />);
    expect(screen.getByRole("alert").textContent).toBe("There's no page here.");
  });

  it("stands as its own document where the frame of the page has failed too", () => {
    const markup = renderToStaticMarkup(<GlobalError />);
    expect(markup).toMatch(/^<html lang="en"/);
    expect(markup).toContain("This page stopped working. Nothing was deleted.");
    expect(markup).toContain('data-piece="reload"');
  });
});
