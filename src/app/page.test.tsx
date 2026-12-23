// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Page from "./page";

afterEach(cleanup);

describe("the first paint", () => {
  it("shows the name and the line that says what to do, as text", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: "Foldlore" })).toBeDefined();
    expect(screen.getByText("Scroll to unfold.")).toBeDefined();
  });

  it("links to the contact section of the main application (FR-01)", () => {
    render(<Page />);
    const link = screen.getByRole("link", { name: "Report a problem" });
    expect(link.getAttribute("href")).toBe("https://piloo.site/#contacts");
  });

  it("puts the logo files on the folded paper, one for day and one for night", () => {
    const { container } = render(<Page />);
    const logos = [...container.querySelectorAll("svg image")].map((image) =>
      image.getAttribute("href"),
    );
    expect(logos).toEqual(["/logo/foldlore_black.svg", "/logo/foldlore_white.svg"]);
  });

  it("hides the picture from screen readers, which have the name as text", () => {
    const { container } = render(<Page />);
    for (const picture of container.querySelectorAll("svg")) {
      expect(picture.getAttribute("aria-hidden")).toBe("true");
    }
  });
});
