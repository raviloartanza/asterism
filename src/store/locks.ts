/**
 * One tab per book (PRD FR-37), by the browser's Web Locks: a lock ends by itself when its
 * tab closes or crashes.
 */
export type Release = () => void;

export type Locks = {
  /** The name for this tab until released; null where another has it. */
  take(name: string): Promise<Release | null>;
  /** Whether someone has the name just now. */
  held(name: string): Promise<boolean>;
  /** Once no one has the name; nothing is taken by waiting. */
  freed(name: string): Promise<void>;
};

/** `manager` is null in a browser that has no locks, which is let through. */
export function createLocks(manager: LockManager | null = globalThis.navigator?.locks ?? null): Locks {
  return {
    take(name) {
      if (!manager) return Promise.resolve(() => {});
      return new Promise((taken) => {
        manager
          .request(name, { ifAvailable: true }, (lock) => {
            if (!lock) return taken(null);
            // The lock is held for as long as this is pending.
            return new Promise<void>((release) => taken(() => release()));
          })
          // Refused where the site's data is blocked: nothing is kept there to be written over.
          .catch(() => taken(() => {}));
      });
    },

    async held(name) {
      if (!manager) return false;
      try {
        return (await manager.query()).held?.some((lock) => lock.name === name) ?? false;
      } catch {
        return false;
      }
    },

    freed(name) {
      if (!manager) return Promise.resolve();
      // Granted as soon as it is free, and given back in the same moment.
      return new Promise((free) => void manager.request(name, () => free()).catch(() => free()));
    },
  };
}
