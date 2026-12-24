"use client";

/**
 * The way into a book until the books stand on the shelf: one button that opens a blank Linen
 * book held in memory. The browser's Back closes it, back to the shelf. The book's code is
 * fetched on the press.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/ui/button";

const noChanges = () => () => {};

export function BlankBook({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  // The button does nothing without JavaScript, so it is there only with it.
  const ready = useSyncExternalStore(noChanges, () => true, () => false);
  const [View, setView] = useState<ComponentType | null>(null);
  const [state, setState] = useState<"closed" | "opening" | "open" | "failed">("closed");
  const button = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const back = (event: PopStateEvent) => {
      if (event.state?.foldlore !== "book") setState("closed");
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  const told = useRef(onOpenChange);
  useEffect(() => {
    told.current = onOpenChange;
  });
  useEffect(() => {
    if (state === "closed" && wasOpen.current) {
      button.current?.querySelector("button")?.focus({ preventScroll: true });
      told.current?.(false);
    }
    if (state === "open") told.current?.(true);
    wasOpen.current = state === "open";
  }, [state]);

  const take = async () => {
    setState("opening");
    try {
      const { BookView } = await import("./book-view");
      setView(() => BookView);
      window.history.pushState({ ...window.history.state, foldlore: "book" }, "");
      setState("open");
    } catch {
      setState("failed");
    }
  };

  return (
    <div ref={button} className="flex flex-col items-center gap-2">
      {ready && (
        <Button variant="primary" className="h-12 px-5" busy={state === "opening"} onClick={() => void take()}>
          Take a blank book
        </Button>
      )}
      {state === "failed" && <p role="alert">The book did not open. Check your connection and try again.</p>}
      {state === "open" && View && createPortal(<View />, document.body)}
    </div>
  );
}
