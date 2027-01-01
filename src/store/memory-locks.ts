import type { Locks } from "./locks";

export function createMemoryLocks(): Locks {
  const held = new Set<string>();
  const waiting = new Map<string, (() => void)[]>();
  return {
    async take(name) {
      if (held.has(name)) return null;
      held.add(name);
      return () => {
        held.delete(name);
        waiting.get(name)?.splice(0).forEach((free) => free());
      };
    },
    async held(name) {
      return held.has(name);
    },
    freed(name) {
      if (!held.has(name)) return Promise.resolve();
      return new Promise((free) => {
        const queue = waiting.get(name) ?? [];
        waiting.set(name, queue);
        queue.push(free);
      });
    },
  };
}
