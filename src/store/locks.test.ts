import { describe, expect, it } from "vitest";
import { createLocks } from "./locks";
import { createMemoryLocks } from "./memory-locks";

/** As much of the Web Locks manager as is used: one holder a name, until its promise ends. */
function manager() {
  const held = new Set<string>();
  const queue: (() => void)[] = [];
  type Run = (lock: object | null) => unknown;
  return {
    async query() {
      return { held: [...held].map((name) => ({ name })), pending: [] };
    },
    async request(name: string, ...asked: [{ ifAvailable: boolean }, Run] | [Run]) {
      const run = asked.at(-1) as Run;
      if (asked.length === 2) {
        expect(asked[0]).toEqual({ ifAvailable: true });
        if (held.has(name)) return run(null);
      } else if (held.has(name)) await new Promise<void>((next) => queue.push(next));
      held.add(name);
      await run({ name });
      held.delete(name);
      queue.shift()?.();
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

  it("say whether a name is held, and when it is free again", async () => {
    const locks = make();
    expect(await locks.held("a")).toBe(false);
    const release = await locks.take("a");
    expect(await locks.held("a")).toBe(true);
    let freed = false;
    const waited = locks.freed("a").then(() => void (freed = true));
    await new Promise((resolve) => setTimeout(resolve));
    expect(freed).toBe(false);
    release!();
    await waited;
    // Nothing is kept by having waited for it.
    await new Promise((resolve) => setTimeout(resolve));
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
