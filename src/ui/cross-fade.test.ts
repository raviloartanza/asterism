// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { crossFade } from "./cross-fade";

describe("the one picture giving way to the other", () => {
  afterEach(() => void Reflect.deleteProperty(document, "startViewTransition"));

  const over = () => new Promise((done) => setTimeout(done));

  it("is made at once where the browser cannot", () => {
    let made = 0;
    crossFade(() => made++);
    expect(made).toBe(1);
  });

  // The browser says by `ready` that it gave the passage up, which fails the run here if
  // nothing listens.
  it("is made all the same, and quietly, where the browser gives the passage up", async () => {
    let made = 0;
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change();
        return { ready: Promise.reject(new DOMException("given up", "AbortError")), finished: Promise.resolve() };
      },
    });
    crossFade(() => made++);
    await over();
    expect(made).toBe(1);
    expect(document.documentElement.dataset.turning).toBeUndefined();
  });
});
