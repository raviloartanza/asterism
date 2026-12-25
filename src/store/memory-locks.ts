/** Locks for tests, shared by the "tabs" that share them. */
import type { Locks } from "./locks";

export function createMemoryLocks(): Locks {
  const held = new Set<string>();
  return {
    async take(name) {
      if (held.has(name)) return null;
      held.add(name);
      return () => void held.delete(name);
    },
  };
}
