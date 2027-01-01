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
        // Those who only wait for it to be free hold it shared, and are not counted.
        return (await manager.query()).held?.some((lock) => lock.name === name && lock.mode === "exclusive") ?? false;
      } catch {
        return false;
      }
    },

    freed(name) {
      if (!manager) return Promise.resolve();
      // Granted as soon as no one has it alone, and given back at once: this resolves when it
      // has been, so that whoever waited does not find itself still holding it.
      return manager.request(name, { mode: "shared" }, () => {}).then(
        () => {},
        () => {},
      );
    },
  };
}
