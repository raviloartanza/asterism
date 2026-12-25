import { describe, expect, it } from "vitest";
import { createLocks } from "./locks";
import { createMemoryLocks } from "./memory-locks";

/** As much of the Web Locks manager as is used: one holder a name, until its promise ends. */
function manager() {
  const held = new Set<string>();
  return {
    async request(name: string, options: { ifAvailable: boolean }, run: (lock: object | null) => unknown) {
      expect(options).toEqual({ ifAvailable: true });
      if (held.has(name)) return run(null);
      held.add(name);
      await run({ name });
      held.delete(name);
    },
  } as unknown as LockManager;
}

describe.each([
  ["the browser's", () => createLocks(manager())],
  ["the tests'", createMemoryLocks],
])("%s locks", (_, make) => {
  it("give a name to one holder at a time, until it lets go", async () => {
    const locks = make();
    const release = await locks.take("a");
    expect(release).toBeTypeOf("function");
    expect(await locks.take("a")).toBeNull();
    expect(await locks.take("b")).toBeTypeOf("function");
    release!();
    await Promise.resolve();
    expect(await locks.take("a")).toBeTypeOf("function");
  });
});

describe("a browser with no locks", () => {
  it("is let through", async () => {
    const locks = createLocks(null);
    expect(await locks.take("a")).toBeTypeOf("function");
  });
});

describe("a browser that blocks the site's data", () => {
  it("refuses its locks too, and is let through like one that has none", async () => {
    const refusing = { request: () => Promise.reject(new DOMException("denied", "SecurityError")) } as unknown as LockManager;
    expect(await createLocks(refusing).take("a")).toBeTypeOf("function");
  });
});
