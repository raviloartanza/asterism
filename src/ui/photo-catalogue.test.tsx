// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhotoCatalogue } from "./photo-catalogue";

const photos = [{ id: "one", small: new Blob(["x"]), width: 400, height: 300 }];

describe("a photo dragged out of the catalogue and let go beside the pages", () => {
  const animate = vi.fn(() => ({ finished: Promise.resolve() }));
  let calm = false;

  beforeEach(() => {
    calm = false;
    animate.mockClear();
    URL.createObjectURL = () => "blob:picture";
    URL.revokeObjectURL = () => {};
    HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"];
    window.matchMedia = ((query: string) => ({ matches: calm && query.includes("reduce") })) as typeof window.matchMedia;
    document.documentElement.style.setProperty("--duration-panel-close", ".2s");
    document.documentElement.style.setProperty("--ease-panel-close", "ease-in");
  });
  afterEach(() => {
    cleanup();
    document.querySelectorAll(".photo-ghost").forEach((ghost) => ghost.remove());
  });

  function dragAway(onPut: () => void = () => {}) {
    const view = render(
      <PhotoCatalogue photos={photos} reading={[]} used={new Set()} trouble={null} touch={false} onChoose={() => {}} onPut={onPut} onLetGo={() => false} />,
    );
    const tile = view.container.querySelector("[data-photo-tile]")!;
    fireEvent.pointerDown(tile, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent(window, Object.assign(new MouseEvent("pointermove", { clientX: 80, clientY: 90 }), { pointerId: 1 }));
    expect(document.querySelector(".photo-ghost")).not.toBeNull();
    fireEvent(window, Object.assign(new MouseEvent("pointerup", { clientX: 80, clientY: 90 }), { pointerId: 1 }));
  }

  it("goes back in the time and by the curve of the tokens", () => {
    dragAway();
    expect(animate).toHaveBeenCalledWith(expect.anything(), { duration: 200, easing: "ease-in" });
  });

  it("is simply gone under less motion", () => {
    calm = true;
    dragAway();
    expect(animate).not.toHaveBeenCalled();
    expect(document.querySelector(".photo-ghost")).toBeNull();
  });

  it("is no press when its click comes, and takes nothing from the keyboard's next one", () => {
    const put = vi.fn();
    dragAway(put);
    const tile = document.querySelector("[data-photo-tile]")!;
    // The click the browser sends as the button comes up.
    fireEvent.click(tile, { detail: 1 });
    expect(put).not.toHaveBeenCalled();
    dragAway(put);
    // A drag that ends away from the tile sends it none: Enter comes next, and counts.
    fireEvent.click(document.querySelectorAll("[data-photo-tile]")[1]!, { detail: 0 });
    expect(put).toHaveBeenCalledOnce();
  });
});
