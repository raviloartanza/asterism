"use client";

/**
 * The photos of the open book: read in one after another, kept, and laid on pages by the
 * catalogue, a drop, or a paste (DESIGN.md, Photos and Mounts). What reads them is fetched
 * when the first is read.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { newPhoto } from "@/book/photo";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import type { Point } from "@/page/geometry";
import type { Rejected } from "@/page/photo-file";
import { holdPhotos } from "@/page/photos";
import type { Editing, Pictured } from "@/page/use-editing";
import type { StoredPhoto } from "@/storage/storage";
import type { Session } from "@/store/visitor-book";
import { land } from "./land";

/** Why pictures that were asked for are not there: of `of` that were chosen, `bad` of them. */
export type Refused = { why: Rejected | "unreached"; bad: number; of: number };

export function refusalOf({ why, bad, of }: Refused) {
  if (why === "unreached") return "This didn't load. Check your connection.";
  if (of > 1) return `${bad} of ${of} pictures can't be read.`;
  if (why === "too-large") return "This picture is too large. It can have up to 40 MB and 50 megapixels.";
  return "This picture can't be read. Try a JPEG, PNG, or WebP.";
}

const merged = (some: readonly StoredPhoto[], others: readonly StoredPhoto[]) => {
  const all = new Map([...some, ...others].map((photo) => [photo.id, photo]));
  return [...all.values()].sort((a, b) => b.added - a.added);
};

export function usePhotos({
  session,
  editing,
  stage,
  wanted,
  pixels,
  pageNow,
}: {
  session: Session;
  editing: Editing;
  /** The open book, in which the pages are. */
  stage: RefObject<HTMLElement | null>;
  /** The catalogue is open: the book's photos are asked for. */
  wanted: boolean;
  /** How many pixels of the screen a page unit has. */
  pixels: () => number;
  /** The page a photo goes to where none was pointed at. */
  pageNow: () => string;
}) {
  const [photos, setPhotos] = useState<StoredPhoto[] | null>(null);
  const [reading, setReading] = useState<readonly string[]>([]);
  /** What could not be read of those chosen, and of the one chosen for an item's print. */
  const [refused, setRefused] = useState<Refused | null>(null);
  const [unreplaced, setUnreplaced] = useState<(Refused & { itemId: string }) | null>(null);
  const [replacing, setReplacing] = useState(false);
  const latest = useRef({ editing, pixels, pageNow });
  useLayoutEffect(() => {
    latest.current = { editing, pixels, pageNow };
  });

  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    void session.photos.list().then((list) => void (gone || setPhotos((had) => merged(had ?? [], list))));
    return () => {
      gone = true;
    };
  }, [wanted, session]);

  /**
   * Reads the files in, one after another, and keeps them: those that could be, in their
   * order, and what is to be said of the others.
   */
  const read = useCallback(
    async (files: readonly File[]) => {
      const keys = files.map(() => crypto.randomUUID());
      // Those still to be read will be the newer: they stand before.
      setReading((now) => [...[...keys].reverse(), ...now]);
      const kept: StoredPhoto[] = [];
      const bad: (Rejected | "unreached")[] = [];
      for (const [index, file] of files.entries()) {
        try {
          const { importPicture } = await import("@/page/photo-import");
          const made = await importPicture(file);
          if (!made.ok) bad.push(made.failure);
          // Where it cannot be kept, the notice says why.
          const stored = made.ok ? await session.photos.add(made.value) : null;
          if (stored?.ok) {
            kept.push(stored.value);
            setPhotos((had) => (had ? merged(had, [stored.value]) : had));
          }
        } catch {
          bad.push("unreached");
        }
        setReading((now) => now.filter((key) => key !== keys[index]));
      }
      const why = bad.every((one) => one === bad[0]) ? bad[0] : "unreadable";
      return { kept, refused: bad.length ? { why, bad: bad.length, of: files.length } : null };
    },
    [session],
  );

  /** Their pictures are decoded first, so that they are there when the items are. */
  const ready = (pictures: readonly Pictured[]) =>
    holdPhotos(
      pictures.map((picture) => newPhoto({ id: picture.id, photo: picture.id, natural: picture, mount: "none", seed: 0, x: 0, y: 0 })),
      latest.current.pixels(),
    );

  /** Puts kept photos on a page, the first of them from where it was seen. */
  const put = useCallback(
    async (pictures: readonly Pictured[], pageId: string, at?: Point, from?: () => DOMRect | null) => {
      const held = await ready(pictures);
      const seen = from?.() ?? null;
      let ids: string[] = [];
      flushSync(() => {
        ids = latest.current.editing.addPhotos(pageId, pictures, at);
      });
      held.release();
      if (stage.current) land(stage.current, ids, seen);
    },
    [stage],
  );

  /** Where a photo stands in the catalogue. */
  const tile = (id: string) => () =>
    stage.current?.querySelector(`[data-photo-tile="${id}"] img`)?.getBoundingClientRect() ?? null;

  return {
    photos,
    reading,
    refused,
    unreplaced,
    replacing,
    put,
    tile,

    /** Chosen from the device: one lies on the page at once, several wait in the catalogue. */
    async choose(files: readonly File[]) {
      setRefused(null);
      const made = await read(files);
      setRefused(made.refused);
      if (files.length === 1 && made.kept.length === 1) {
        await put(made.kept, latest.current.pageNow(), undefined, tile(made.kept[0].id));
      }
    },

    /** Dropped on a page, or pasted: they lie there. False where something could not be read. */
    async lay(files: readonly File[], pageId: string, at?: Point) {
      setRefused(null);
      const made = await read(files);
      setRefused(made.refused);
      if (made.kept.length) await put(made.kept, pageId, at);
      return !made.refused;
    },

    /** Another picture in the same print. */
    async replace(pageId: string, itemId: string, file: File) {
      setUnreplaced(null);
      setReplacing(true);
      const { kept, refused } = await read([file]);
      setUnreplaced(refused && { ...refused, itemId });
      if (kept.length) {
        const held = await ready(kept);
        flushSync(() => latest.current.editing.replacePhoto(pageId, itemId, kept[0]));
        held.release();
      }
      setReplacing(false);
    },
  };
}

/**
 * Pictures dropped on the open book or pasted into it: files only, never an address or markup
 * that came along.
 */
export function useArrivals({
  live,
  stage,
  lay,
  pageNow,
}: {
  live: boolean;
  stage: RefObject<HTMLElement | null>;
  lay: (files: readonly File[], pageId: string, at?: Point) => void;
  pageNow: () => string;
}) {
  const latest = useRef({ lay, pageNow });
  useLayoutEffect(() => {
    latest.current = { lay, pageNow };
  });
  useEffect(() => {
    const here = stage.current;
    if (!live || !here) return;
    const filesIn = (data: DataTransfer | null) => data?.types.includes("Files") ?? false;
    // Without this the browser would leave the book to show the file.
    const over = (event: DragEvent) => {
      if (!filesIn(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = "copy";
    };
    const drop = (event: DragEvent) => {
      if (!filesIn(event.dataTransfer)) return;
      event.preventDefault();
      const files = [...event.dataTransfer!.files];
      const page = (event.target as Element).closest?.<HTMLElement>("[data-page]");
      if (files.length && page) latest.current.lay(files, page.dataset.page!, pointOn(page, event));
    };
    const paste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (!files.length) return;
      const target = event.target as HTMLElement | null;
      // Words copied with their pictures go into the field as words.
      if (target?.closest?.("input, textarea") && event.clipboardData!.getData("text/plain")) return;
      event.preventDefault();
      latest.current.lay(files, latest.current.pageNow());
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [live, stage]);
}

/** Where on a page something was let go, in page units. */
export function pointOn(page: Element, { clientX, clientY }: { clientX: number; clientY: number }): Point {
  const box = page.getBoundingClientRect();
  return { x: ((clientX - box.left) / box.width) * PAGE_WIDTH, y: ((clientY - box.top) / box.height) * PAGE_HEIGHT };
}
