import { describe, expect, it } from "vitest";
import { createLocks } from "./locks";
import { createMemoryLocks } from "./memory-locks";

/**
 * As much of the Web Locks manager as is used. Exclusive holds a name alone; shared ones wait
 * for it. As in a browser, a lock is given back a moment after its callback has returned.
 */
function manager() {
  const held: { name: string; mode: "exclusive" | "shared" }[] = [];
  const queue: (() => void)[] = [];
  type Options = { ifAvailable?: boolean; mode?: "shared" };
  type Run = (lock: object | null) => unknown;
  const exclusive = (name: string) => held.some((lock) => lock.name === name && lock.mode === "exclusive");
  return {
    async query() {
      return { held: [...held], pending: [] };
    },
    async request(name: string, ...asked: [Options, Run] | [Run]) {
      const run = asked.at(-1) as Run;
      const options: Options = asked.length === 2 ? asked[0] : {};
      const mode: "exclusive" | "shared" = options.mode ?? "exclusive";
      const free = () => (mode === "shared" ? !exclusive(name) : !held.some((lock) => lock.name === name));
      while (!free()) {
        if (options.ifAvailable) return run(null);
        await new Promise<void>((next) => queue.push(next));
      }
      const lock = { name, mode };
      held.push(lock);
      await run(lock);
      await new Promise((resolve) => setTimeout(resolve));
      held.splice(held.indexOf(lock), 1);
      queue.splice(0).forEach((next) => next());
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
    await new Promise((resolve) => setTimeout(resolve, 5));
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
    // Nothing is kept by having waited for it: the one who waited does not see itself there.
    expect(await locks.held("a")).toBe(false);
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
