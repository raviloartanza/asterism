"use client";

/**
 * The open book: the 3D binding behind, the flat pages over it, and the ways of turning,
 * wired together. It covers the window. The cover's movement leads to it and back; without one,
 * under less motion or without graphics, it gives way by a cross-fade. Until it is shown, and as
 * it goes, it is out of reach.
 */
import { GoldTile } from "@/ui/gold-tile";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type Ref } from "react";
import { createPortal, flushSync } from "react-dom";
import { coverRect, LEFT_PANEL, RIGHT_PANEL, roomOf, shapeOf, sheetHeight, viewOf, type Layout, type Viewport } from "@/book/open-book";
import { serveCutouts } from "@/page/cutouts";
import { createPictures, type Pictures } from "@/page/pictures";
import { cleanTitle } from "@/book/title";
import { usedPhotos, zoomedTo, zoomOf, zoomRange } from "@/book/photo";
import { cutName, landedSticker } from "@/book/sticker";
import { MAX_PAGES, type Cutout, type Item, type Photo } from "@/book/types";
import { FlatPage } from "@/page/flat-page";
import { bounds } from "@/page/geometry";
import { frameOf, reachOf } from "@/page/handles";
import { useTouch } from "@/page/selection-frame";
import { invited } from "@/page/invitation";
import { outerOf } from "@/page/item-box";
import { holdPhotos, naturalSize, servePhotos } from "@/page/photos";
import type { Seen } from "@/ui/cutting-table";
import { shownOn } from "@/page/shown";
import { useEditing } from "@/page/use-editing";
import { visitOf } from "@/page/visit";
import type { Session } from "@/store/visitor-book";
import { Button } from "@/ui/button";
import { Piece } from "@/ui/dock";
import { FlatBookFrame } from "@/ui/flat-book-frame";
import { HistoryControls } from "@/ui/history-controls";
import { Icon } from "@/ui/icons/icon";
import * as icons from "@/ui/icons/editor-meanings";
import { Rail } from "@/ui/rail";
import { ItemBar } from "@/ui/item-bar";
import { DrawTools } from "@/ui/draw-tools";
import { OFFERS, type ItemActions, type TextActions } from "@/ui/offers";
import { SkyHoldControl } from "@/ui/sky-hold-control";
import { SaveStatus } from "@/ui/save-status";
import { SidePanel } from "@/ui/side-panel";
import { ErrorState } from "@/ui/states";
import { TitleField } from "@/ui/title-field";
import { TurnControls } from "@/ui/turn-controls";
import type { Scene, Way } from "@/scene";
import type { StyleLook } from "@/book/styles";
import { useMovement, type ClosedSide } from "./use-movement";
import { pointOn, refusalOf, useArrivals, usePhotos } from "./use-photos";
import { land } from "./land";
import type { Graphics } from "./use-scene";
import { useDraw } from "./use-draw";
import { useTurnInput } from "./use-turn-input";
import { useTools, type Tool } from "./use-tools";
import { useTurning } from "./use-turning";
import { useGlide, useGlidingLayout } from "./use-glide";
import { barPlace, originOf } from "./bar-place";
import { usePanels } from "./use-panels";
import { panelsOf, SECTION_NAMES, SECTIONS, useRegions, type Section } from "./regions";
import "./editor.css";

export type BookHandle = {
  /** Puts what is being written into the book, lands any turn, and tells where it lies open. */
  settle(): void;
  /** Whether a movement of the cover is under way, so that it can be turned back. */
  underway(): boolean;
  /** The movement under way goes toward the open book, or back to the closed one. */
  turn(way: Way): void;
};

export function BookView({
  scene,
  graphics,
  session,
  live,
  closed,
  pictures,
  onReady,
  onClose,
  onGone,
  dock,
  beside,
  onRoom,
  ref,
}: {
  /** The one scene, closed book and open, once it is there; and what it draws with. */
  scene: Scene | null;
  graphics: Graphics;
  /** The book, taken to be changed. */
  session: Session;
  /** Whether it is the view: shown, and within reach. */
  live: boolean;
  /** The closed book it opens from, where there is one to move from. */
  closed?: ClosedSide;
  /** Where painted pages are kept, if others paint them too. */
  pictures?: Pictures;
  /** There is something to show. */
  onReady: () => void;
  /** The visitor asks for it to be closed. */
  onClose: () => void;
  /** It has gone, by the movement or by the cross-fade. */
  onGone?: () => void;
  /** Where its tools stand: its part of the dock. */
  dock?: HTMLElement | null;
  /** Where the properties panel stands: after the dock, as the Tab key goes. In place where none
      is given. */
  beside?: HTMLElement | null;
  /** What of the window stands beside the book, so that the dock keeps under its room. */
  onRoom?: (left: number, right: number, panel: number) => void;
  ref?: Ref<BookHandle>;
}) {
  const { store, saver } = session;
  const book = useSyncExternalStore(store.subscribe, store.book, store.book)!;
  const saved = useSyncExternalStore(saver.subscribe, saver.state, saver.state);
  // Before anything of the book is painted, where its photos come from is told.
  useState(() => servePhotos(session.photos.get));
  useState(() => serveCutouts((id) => store.book()?.cutouts.find((cutout) => cutout.id === id)));
  const [start] = useState(book.lastPage);
  const editing = useEditing(store);
  // A new box begins in the ink and the typeface of the last visit too.
  useEffect(() => visitOf(store).from(session.writing, session.keepWriting), [session, store]);
  const [tool, setTool] = useState<Tool>(null);
  const touch = useTouch();
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  /** Which panels stand, for which the book moves aside or up, and for nothing else. */
  const { shown: stands, toSection, toProperties, foldAll } = useRegions(viewport);
  const standing = panelsOf(stands);
  const shape = viewport ? shapeOf(viewport) : "wide";
  const phone = shape === "phone";
  /** The selected item as it stands, being written or not. */
  const item =
    editing.selection &&
    (editing.selection.draft ??
      book.pages.find((page) => page.id === editing.selection!.pageId)?.items.find((one) => one.id === editing.selection!.itemId));
  /** How far down its page what was selected stood when the panel came: chosen once. */
  const [stood, setStood] = useState<number | null>(null);
  const [hadProperties, setHadProperties] = useState(false);
  if (stands.properties !== hadProperties) {
    setHadProperties(stands.properties);
    setStood(stands.properties && item ? item.y : null);
  }
  const [layout, setLayout] = useGlidingLayout(viewport, standing, stood);
  const flat = useRef<HTMLDivElement>(null);
  /** What stands outside the open book and gives way with it. */
  const besideBook = useRef<HTMLDivElement>(null);
  const [painted] = useState(() => pictures ?? createPictures(16));

  /** The scene whose canvas is here. */
  const here = useRef<Scene | null>(null);
  const bring = useCallback(() => {
    here.current = scene;
    scene?.open(host.current!);
  }, [scene]);
  const first = useRef(start);
  const shown = useRef<() => void>(() => {});
  const ended = useCallback(
    (way: Way) => {
      if (way === "close") return onGone?.();
      shown.current();
      onReady();
    },
    [onReady, onGone],
  );
  const movement = useMovement({ scene, closed, live, layout, book, first, pictures: painted, root, beside: besideBook, open: bring, ended });
  const { moves, playing, due, underway, turn: turnBack } = movement;
  // The scene's canvas comes over from the closed book: before anything asks it to show. A
  // movement brings it itself, in the frame it begins with.
  useLayoutEffect(() => {
    if (!moves && here.current !== scene) bring();
  }, [scene, moves, bring]);

  const turns = useTurning({
    scene,
    book,
    layout,
    finishWriting: () => editing.finish(),
    start,
    pictures: painted,
    held: due !== null,
    quiet: tool !== null,
    covered: tool === "draw",
  });
  useGlide({ layout, setLayout, panels: standing, at: stood, prepare: turns.prepare, layers: [host, flat], stage: root });
  // The sky gives way while the book moves: an opening, a closing, a sheet in the air.
  const bookMoves = playing || turns.turning !== null;
  const sky = closed?.sky;
  useEffect(() => {
    if (!bookMoves) return;
    const behind = sky?.current;
    behind?.busy(true);
    return () => behind?.busy(false);
  }, [bookMoves, sky]);
  useLayoutEffect(() => {
    first.current = turns.first;
    shown.current = turns.shown;
  });
  // A book that is not shown is not turned.
  const { begin: turn } = turns;
  const begin = useCallback<typeof turn>((...move) => live && turn(...move), [live, turn]);
  const input = useTurnInput({ ...turns, begin, layout, turning: turns.turning !== null });

  // Where a movement leads here, it says when it has arrived.
  const ready = layout !== null && !moves && (graphics === "none" || turns.drawn);
  useEffect(() => {
    if (ready) onReady();
  }, [ready, onReady]);

  // What is being typed is saved as the book would have it; the book itself changes once.
  const { pending, selection } = editing;
  useEffect(() => session.sketch(pending()), [session, pending, selection, book]);
  // And the page it lies open at, which is where it opens next.
  useEffect(() => {
    if (layout) session.see(turns.first);
  }, [session, layout, turns.first]);

  const current = useRef({ editing, turns });
  useLayoutEffect(() => {
    current.current = { editing, turns };
  });

  useLayoutEffect(() => {
    const measure = () => {
      const element = root.current!;
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        dpr: window.devicePixelRatio || 1,
        touch: window.matchMedia?.("(pointer: coarse)").matches,
      };
      setViewport((was) => {
        if (was && was.width === next.width && was.dpr === next.dpr) {
          // A keyboard that shrinks the window must not shrink the page being written.
          const writing = current.current.editing.current()?.draft;
          if (was.height === next.height || (writing && next.height < was.height)) return was;
        }
        return next;
      });
    };
    const resize = () => {
      current.current.turns.finish();
      measure();
    };
    measure();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      settle() {
        flushSync(() => current.current.editing.finish());
        session.see(current.current.turns.rest());
      },
      underway,
      turn: turnBack,
    }),
    [session, underway, turnBack],
  );

  useEffect(() => {
    if (live) root.current!.focus({ preventScroll: true });
  }, [live]);

  // Once it has been the view and is no more, it is gone when no fade is left to run. Not told
  // by the fade's own end: one closed before it was ever painted has none, and sends no event.
  const wasLive = useRef(false);
  useEffect(() => {
    if (live) wasLive.current = true;
    // A closing movement says itself when the book has gone.
    if (live || !wasLive.current || moves) return;
    let going = true;
    const fades = root.current!.getAnimations?.() ?? [];
    void Promise.allSettled(fades.map((fade) => fade.finished)).then(() => going && onGone?.());
    return () => {
      going = false;
    };
  }, [live, moves, onGone]);

  // Pages that are turned away take the focus with them: it stays in the book, so that the
  // keyboard goes on from there.
  useEffect(() => {
    if (!live) return;
    const focused = document.activeElement;
    if (focused === document.body || focused?.closest("[inert]")) root.current?.focus({ preventScroll: true });
  }, [turns.first, turns.turning, live]);

  const count = book.pages.length;
  const chosen = editing.selection;
  const views = [turns.first, ...(turns.leaving === null ? [] : [turns.leaving])];

  const seen = layout ? viewOf(turns.first, layout.shown, count) : null;
  const inView = [seen?.left, seen?.right].filter((index) => index !== null && index !== undefined);
  const draw = useDraw({ store, kept: session.tools, keep: session.keepTools });
  const tools = useTools({
    draw,
    store,
    book,
    editing,
    inView: inView.length ? inView : [0],
    show: turns.show,
    jump: turns.jump,
    live,
    tool,
    setTool,
    section: stands.section,
    // On a phone a panel from below would stand over the page the tool is for.
    taking: () => phone && foldAll(),
  });
  const pageNow = () => store.book()!.pages[tools.current].id;
  // Turning the page ends the drawing: the next stroke begins another.
  const { end: endDrawing } = draw;
  useEffect(() => endDrawing(), [turns.first, endDrawing]);
  const photos = usePhotos({
    session,
    editing,
    stage: root,
    wanted: stands.section === "photos",
    pixels: () => (layout?.scale ?? 1) * (viewport?.dpr ?? 1),
    pageNow,
  });
  /** Dropped or pasted: what could not be read is said in the catalogue, which comes for it. */
  const lay = (files: readonly File[], pageId: string, at?: { x: number; y: number }) => {
    editing.finish();
    void photos.lay(files, pageId, at).then((all) => all || openSection("photos"));
  };
  useArrivals({ live, stage: root, lay, pageNow });
  // The bar's small plates come with the panels' code, once one is asked for.
  const [plates, setPlates] = useState(false);
  /** The photo on the cutting table, with where its print was seen. */
  const [cutting, setCutting] = useState<{ pageId: string; item: Photo; seen: Seen } | null>(null);
  const { panels, failed, retry } = usePanels(
    // Not while the cover moves: the movement is not to share a frame with what comes after it.
    (stands.section !== null ||
      stands.properties ||
      plates ||
      cutting !== null ||
      editing.selection?.crop !== undefined ||
      // The styles' row above a phone's bar.
      (phone && tool === "write")) &&
      !playing &&
      due === null,
  );
  /** Said in the plate that asked, where that code cannot be had. */
  const unreached = failed && (
    <ErrorState action={{ label: "Try again", onPress: retry }}>This didn&apos;t load. Check your connection.</ErrorState>
  );
  /** How often the visitor has asked for each panel: the keyboard goes into what they asked for. */
  const [asked, setAsked] = useState({ left: 0, right: 0 });
  function openSection(section: Section) {
    setAsked((was) => ({ ...was, left: was.left + 1 }));
    toSection(section);
  }
  /** A press on a piece of the rail, or of a phone's bar: its section, or none to fold. */
  const pickSection = (section: Section | null) => {
    if (section === null) return toSection(null);
    turns.finish();
    // What is being written is put into the book; what is selected stays selected.
    editing.finish(true);
    // What adds to the page puts the drawing away; the paper and the pages are part of it.
    if (tools.tool === "write" || section === "stickers" || section === "photos" || section === "styles") tools.putDown();
    openSection(section);
  };
  /** What the properties panel was opened by, which the keyboard goes back to. */
  const openedBy = useRef("[data-details]");
  const openProperties = (from: string) => {
    openedBy.current = from;
    setAsked((was) => ({ ...was, right: was.right + 1 }));
    toProperties(true);
  };
  /** A panel is folded: the keyboard goes to what opens it again. */
  const foldLeft = () => {
    const was = stands.section;
    flushSync(() => toSection(null));
    document.querySelector<HTMLElement>(`[data-tool="${was}"]`)?.focus({ preventScroll: true });
  };
  const foldRight = () => {
    flushSync(() => toProperties(false));
    const openers = [openedBy.current, "[data-details]", "[data-open-properties]"];
    const opener = openers.map((selector) => document.querySelector<HTMLElement>(selector)).find(Boolean);
    (opener ?? root.current)?.focus({ preventScroll: true });
  };
  /** The section whose panel stands, or last stood: it leaves with what it held. */
  const [section, setSection] = useState<Section>("stickers");
  if (stands.section && stands.section !== section) setSection(stands.section);
  const inUse = tools.tool !== null || editing.selection !== null;
  /** What the window leaves the book, which the dock and the plates over it keep to. */
  const room = viewport ? roomOf(viewport, standing) : { left: 0, right: 0, top: 0, bottom: 0 };
  const panelWidth = !phone && standing.right ? RIGHT_PANEL : 0;
  useLayoutEffect(() => onRoom?.(room.left, room.right, panelWidth), [room.left, room.right, panelWidth, onRoom]);

  /** Where something of a page's box lies on the screen, in CSS pixels. */
  const onScreen = () => {
    const selection = editing.selection;
    if (!selection || !layout || !seen || turns.turning !== null || playing) return null;
    const index = book.pages.findIndex((page) => page.id === selection.pageId);
    const rect = index === seen.left ? layout.left : index === seen.right ? layout.right : null;
    const page = book.pages[index];
    const box = selection.crop?.item ?? selection.draft ?? page?.items.find((item) => item.id === selection.itemId);
    if (!rect || !box) return null;
    // Of a photo, what its mount adds is part of it; the mount is away while it is cropped.
    const shown = selection.crop ? box : outerOf(shownOn(box, page.paper));
    const around = bounds(shown);
    const reach = reachOf(frameOf(shown, layout.scale, touch), touch);
    const on = (x: number, y: number) => ({ x: rect.x + x * layout.scale, y: rect.y + y * layout.scale });
    const [from, to] = [on(around.left, around.top), on(around.right, around.bottom)];
    return {
      index,
      rect,
      middle: (from.x + to.x) / 2,
      item: { left: from.x, top: from.y, right: to.x, bottom: to.y },
      handles: {
        left: rect.x + reach.left,
        top: rect.y + reach.top,
        right: rect.x + reach.right,
        bottom: rect.y + reach.bottom,
      },
    };
  };
  const boxAt = onScreen();
  // Also while its page is turned away: what the panel says of it stays.
  const itemsThere = (chosen && book.pages.find((page) => page.id === chosen.pageId)?.items) || [];
  const order = itemsThere.findIndex((item) => item.id === editing.selection?.itemId);
  /** A button of this width, about `x` where it fits the book's room. */
  const within = (x: number, width: number) =>
    Math.min(Math.max(x, room.left + width / 2 + 8), (viewport?.width ?? 0) - room.right - width / 2 - 8);
  /** Where the item bar stands by the selected item: always inside the book's room. */
  const byItem = (size: { width: number; height: number }) => {
    const { item, handles } = boxAt!;
    const place = barPlace(item, handles, size, {
      left: room.left,
      top: room.top,
      right: viewport!.width - room.right,
      bottom: viewport!.height - room.bottom,
    });
    return { ...place, origin: originOf(item, place) };
  };
  /** The crop needs the picture's own size, which storage knows. A panel from below gives it room. */
  const cropPhoto = (pageId: string, item: Photo) => {
    if (phone) foldAll();
    void naturalSize(item.photo).then((natural) => natural && editing.startCrop(pageId, item.id, natural));
  };
  /**
   * Puts a sticker of "My stickers" on a page: its picture is decoded first, so that it is
   * there when the item is, and it comes from where it was seen.
   */
  const putSticker = async (cutout: Cutout, pageId: string, at?: { x: number; y: number }, from?: DOMRect) => {
    const shown = landedSticker({ id: cutout.id, cutout: cutout.id, line: cutout.line, x: 0, y: 0 });
    const held = await holdPhotos([shown], (layout?.scale ?? 1) * (viewport?.dpr ?? 1));
    let id: string | undefined;
    flushSync(() => {
      id = editing.addSticker(pageId, cutout.id, at);
    });
    held.release();
    if (id && root.current) land(root.current, [id], from ?? null);
  };
  /** A box in a ready style, in the middle of a page or where its piece was let go, written at once. */
  const putStyle = (look: StyleLook, pageId: string, at?: { x: number; y: number }) => {
    turns.finish();
    return flushSync(() => editing.writeIn(pageId, look, at));
  };
  /** The page under a point of the window; none where the interface lies over it. */
  const pageAt = (point: { x: number; y: number }) => {
    const at = document.elementFromPoint(point.x, point.y);
    const page = at?.closest("[data-chrome]") ? null : at?.closest<HTMLElement>("[data-page]");
    return page ? { id: page.dataset.page!, where: pointOn(page, { clientX: point.x, clientY: point.y }) } : null;
  };
  /** Takes a photo to the cutting table: its print is lifted from where it is seen. */
  const cutOut = (pageId: string, item: Photo) => {
    editing.finish(true);
    if (phone) foldAll();
    const print = document.querySelector<HTMLElement>(`[data-item="${item.id}"]`)?.getBoundingClientRect();
    if (!print || !layout) return;
    const seen = { x: print.x + print.width / 2, y: print.y + print.height / 2, width: item.width * layout.scale, tilt: item.tilt };
    setCutting({ pageId, item, seen });
  };
  /** The sticker takes the photo's place; its element is given back, for the piece to fall to. */
  const applyCut = (line: Cutout["line"]) => {
    const { pageId, item } = cutting!;
    const cutouts = store.book()!.cutouts;
    const cutout = { id: crypto.randomUUID(), bookId: book.id, photo: item.photo, line, name: cutName(cutouts), kept: true, added: Date.now() };
    flushSync(() => editing.cut(pageId, item.id, cutout));
    return root.current?.querySelector<HTMLElement>(`[data-item="${item.id}"]`) ?? null;
  };
  const endCutting = () => {
    const id = cutting!.item.id;
    setCutting(null);
    // The keyboard goes back to what was cut.
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-item="${id}"]`)?.focus());
  };
  /** Takes Draw up again in a drawing. */
  const drawOn = (pageId: string, itemId: string) => tools.takeDraw({ pageId, itemId });
  const drawing = tools.tool === "draw";
  const actionsOf = (pageId: string, item: Item): ItemActions => {
    const common = {
      paper: book.pages.find((page) => page.id === pageId)!.paper,
      first: order === 0,
      last: order === itemsThere.length - 1,
      size: (by: number, hold?: object) => editing.resize(pageId, item.id, by, hold),
      step: (step: Parameters<TextActions["step"]>[0], how?: Parameters<TextActions["step"]>[1]) =>
        editing.arrange(pageId, item.id, step, how),
      set: (figures: Parameters<TextActions["set"]>[0]) => editing.set(pageId, item.id, figures),
      order: (by: 1 | -1) => editing.order(pageId, item.id, by),
      duplicate: () => editing.duplicate(pageId, item.id),
      remove: () => editing.remove(pageId, item.id),
    };
    if (item.kind === "photo") {
      const trouble = photos.unreplaced?.itemId === item.id ? refusalOf(photos.unreplaced) : null;
      return {
        ...common,
        item,
        crop: () => cropPhoto(pageId, item),
        cut: () => cutOut(pageId, item),
        mount: (mount) => editing.mount(pageId, item.id, mount),
        replace: (file) => void photos.replace(pageId, item.id, file),
        replacing: photos.replacing,
        trouble,
        describe: (description, hold) => editing.describe(pageId, item.id, description, hold),
      };
    }
    if (item.kind === "drawing") {
      return {
        ...common,
        item,
        colour: (colour, hold) => editing.recolour(pageId, item.id, colour, hold),
        finish: (finish) => editing.refinish(pageId, item.id, finish),
        weigh: (share, hold) => editing.weigh(pageId, item.id, share, hold),
        drawOn: () => drawOn(pageId, item.id),
        describe: (description, hold) => editing.describe(pageId, item.id, description, hold),
      };
    }
    if (item.kind === "sticker") {
      const cutout = book.cutouts.find((one) => one.id === item.cutout);
      return {
        ...common,
        item,
        name: cutout?.name ?? "",
        kept: cutout?.kept ?? false,
        rename: (name, hold) => editing.rename(item.cutout, name, hold),
        keep: (kept) => editing.keep(item.cutout, kept),
      };
    }
    return {
      ...common,
      item,
      recent: editing.recent(),
      look: (patch, hold) => editing.look(pageId, item.id, patch, hold),
      wear: (look) => editing.wear(pageId, item.id, look),
      bold: () => editing.bold(pageId, item.id),
      italic: () => editing.italic(pageId, item.id),
    };
  };
  const actions = chosen && item ? actionsOf(chosen.pageId, item) : null;

  const turnControls = (
    <TurnControls
      first={turns.first + 1}
      last={Math.min(count, turns.first + (layout?.shown ?? 1))}
      count={count}
      shown={layout?.shown ?? 1}
      onTurn={(direction) => void turns.begin(direction, "bottom", "play")}
    />
  );
  const history = (inRail: boolean) => (
    <HistoryControls
      inRail={inRail}
      canUndo={store.canUndo()}
      canRedo={store.canRedo()}
      onUndo={() => tools.travel(true)}
      onRedo={() => tools.travel(false)}
    />
  );
  /** The title, which is also its field: at the head of the left panel, or in a phone's row. */
  const titleField = (
    <TitleField
      title={book.title}
      onRename={(title) => store.apply({ type: "set-title", title: cleanTitle(title) })}
      onDone={() => {}}
    />
  );
  /** A piece of the bar or the dock that takes a tool up. */
  const writePiece = (
    <Piece
      id="write"
      data-tool="write"
      icon={icons.write}
      name="Write"
      aria-pressed={tools.tool === "write"}
      // A press with no pointer is the keyboard's, or a screen reader's.
      onClick={(event) => tools.write(event.detail === 0)}
    />
  );
  const drawPiece = (
    <Piece
      id="draw"
      data-tool="draw"
      icon={icons.draw}
      name="Draw"
      onClick={() => {
        turns.finish();
        tools.takeDraw();
      }}
    />
  );
  const inDock = drawing ? (
    <DrawTools
      draw={draw}
      paper={book.pages[tools.current].paper}
      scale={layout?.scale ?? 1}
      nav={<div className="dock-nav">{turnControls}</div>}
      Content={panels?.DrawPlateContent}
      unreached={unreached}
      onPlate={() => setPlates(true)}
      onMore={() => {
        turns.finish();
        openProperties('[data-piece="colour"]');
      }}
      onDone={tools.doneDrawing}
    />
  ) : phone ? (
    // The page buttons above, and under them what adds to the page and what belongs to the book.
    <>
      <div className="dock-nav">{turnControls}</div>
      {writePiece}
      {drawPiece}
      {/* The styles have no piece here: they stand in a row above the bar while Write is in use. */}
      {SECTIONS.filter((one) => one !== "styles").map((one) => (
        <Piece
          key={one}
          id={one}
          data-tool={one}
          icon={icons[one]}
          name={SECTION_NAMES[one]}
          aria-pressed={stands.section === one}
          onClick={() => pickSection(stands.section === one ? null : one)}
        />
      ))}
    </>
  ) : (
    <>
      <Piece
        id="select"
        data-tool="select"
        icon={icons.select}
        name="Select"
        aria-pressed={tools.tool === null}
        onClick={tools.putDown}
      />
      {writePiece}
      {drawPiece}
      <span className="groove" data-piece="groove-nav" aria-hidden="true" />
      <div className="dock-nav">{turnControls}</div>
    </>
  );
  /** Which pages the Paper section acts on, where two lie open. */
  const pageChoice =
    section === "paper" &&
    (inView.length > 1 ? (
      <div role="group" aria-label="Which page" className="page-choice">
        <GoldTile />
        {inView.map((index) => (
          <Button
            key={index}
            className="px-3"
            variant="quiet"
            aria-pressed={index === tools.current}
            onClick={() => tools.choose(index)}
          >
            Page {index + 1}
          </Button>
        ))}
      </div>
    ) : (
      <p className="text-label tabular-nums">Page {tools.current + 1}</p>
    ));
  const properties = drawing || actions;
  const rightSide = (
    <div ref={besideBook} className="beside" data-moving={playing} data-held={due === "close" && !playing} data-graphics={graphics}>
      {layout && !phone && !stands.properties && (
        <Button
          variant="quiet"
          className="icon-key open-properties"
          data-chrome
          data-controls
          data-open-properties
          aria-label="Open properties"
          data-tip="Open properties"
          onClick={() => {
            editing.finish(true);
            openProperties("[data-open-properties]");
          }}
        >
          <Icon of={icons.openRight} />
        </Button>
      )}
      {layout && viewport && (
        <SidePanel
          label={drawing ? OFFERS.drawing.name : item ? OFFERS[item.kind].name : "Properties"}
          panel="right"
          side={phone ? "bottom" : "right"}
          size={phone ? sheetHeight(viewport, "right") : RIGHT_PANEL}
          holds={drawing ? "line" : item ? item.id : "nothing"}
          open={stands.properties}
          asked={asked.right}
          waiting={Boolean(properties) && !panels && !failed}
          low={shape === "low"}
          onFold={foldRight}
        >
          {properties ? unreached : null}
          {properties ? (
            panels &&
            (drawing ? (
              <panels.DrawLinePart draw={draw} paper={book.pages[tools.current].paper} />
            ) : (
              <panels.ItemParts kind={actions!.item.kind} actions={actions!} />
            ))
          ) : (
            <p className="panel-empty">{touch ? "Tap" : "Click"} something on the page to change how it looks.</p>
          )}
        </SidePanel>
      )}
    </div>
  );
  return (
    <div
      ref={root}
      role="region"
      aria-label="Open book"
      tabIndex={-1}
      data-graphics={graphics}
      data-tool={tools.tool ?? undefined}
      data-turning={turns.turning !== null}
      data-live={live}
      data-moving={playing}
      // Still on view while the closing is made ready.
      data-held={due === "close" && !playing}
      // One page at a time: the page before runs on to the left, and gives way to the sky at
      // the book's own edge (globals.css).
      data-one={layout?.shown === 1 || undefined}
      style={layout?.shown === 1 ? ({ "--book-edge": `${coverRect(layout).x}px` } as CSSProperties) : undefined}
      inert={!live}
      className="open-book fixed inset-0 touch-pinch-zoom overflow-hidden outline-none select-none"
      {...input}
    >
      <div ref={host} data-scene-host aria-hidden="true" className="absolute inset-0" />
      {/* The rail first, then what the panel beside it holds, then the page (DESIGN.md,
          Accessibility). A phone has no rail: the way back and the title are a row of its own. */}
      {layout && !phone && (
        <Rail section={stands.section} onSection={pickSection} onBack={onClose}>
          {!stands.section && (
            <>
              {history(true)}
              <SaveStatus state={saved} />
            </>
          )}
        </Rail>
      )}
      {phone && (
        <div data-chrome data-keep-clear data-solid className="book-top">
          <Button variant="quiet" aria-label="Close the book" data-tip="Close the book" className="icon-key" onClick={onClose}>
            <Icon of={icons.back} />
          </Button>
          {titleField}
          <SaveStatus state={saved} />
          {history(false)}
        </div>
      )}
      {layout && viewport && (
        <SidePanel
          label={SECTION_NAMES[section]}
          panel="left"
          side={phone ? "bottom" : "left"}
          size={phone ? sheetHeight(viewport, "left") : LEFT_PANEL}
          holds={section}
          open={stands.section !== null}
          asked={asked.left}
          waiting={!failed && (!panels || (section === "photos" && photos.photos === null))}
          head={
            !phone && (
              <>
                <div className="panel-book">
                  {titleField}
                  <SaveStatus state={saved} />
                </div>
                {history(false)}
              </>
            )
          }
          above={pageChoice}
          low={shape === "low"}
          onFold={foldLeft}
        >
          {unreached}
          {panels && section === "pages" && (
            <panels.PageOverview
              book={store}
              pages={book.pages}
              current={tools.current}
              inView={inView}
              removed={tools.removedNumber}
              onUndoRemoval={tools.putBack}
              onDismissRemoval={tools.dismissRemoval}
              onGo={tools.go}
              onAdd={tools.add}
              onMove={tools.move}
              onRemove={tools.remove}
            >
              {phone && <SkyHoldControl inMenu />}
            </panels.PageOverview>
          )}
          {panels && section === "styles" && (
            <panels.StyleCatalogue
              touch={touch}
              onPut={(look) => putStyle(look, pageNow())}
              onLetGo={(look, point) => {
                const page = pageAt(point);
                return page ? putStyle(look, page.id, page.where) : null;
              }}
            />
          )}
          {panels && section === "paper" && (
            <panels.PaperPanel paper={book.pages[tools.current].paper} onPaper={tools.setPaper} onAll={tools.paperAll} />
          )}
          {panels && section === "stickers" && (
            <panels.StickerCatalogue
              mine={book.cutouts.filter((cutout) => cutout.kept).toSorted((a, b) => b.added - a.added)}
              touch={touch}
              onPut={(cutout, from) => void putSticker(cutout, pageNow(), undefined, from)}
              onLetGo={(cutout, point, from) => {
                const page = pageAt(point);
                return page ? putSticker(cutout, page.id, page.where, from) : false;
              }}
              onRename={editing.rename}
              onTakeOut={(id) => editing.keep(id, false)}
              onChoosePhoto={() => openSection("photos")}
            />
          )}
          {panels && section === "photos" && (
            <panels.PhotoCatalogue
              photos={photos.photos}
              reading={photos.reading}
              used={usedPhotos(book)}
              trouble={photos.refused && refusalOf(photos.refused)}
              touch={touch}
              onChoose={(files) => void photos.choose(files)}
              onPut={(photo) => void photos.put([photo], pageNow(), undefined, photos.tile(photo.id))}
              onLetGo={(photo, point, from) => {
                const page = pageAt(point);
                return page ? photos.put([photo], page.id, page.where, () => from) : false;
              }}
            />
          )}
        </SidePanel>
      )}
      {/* The flat book and its pages, which travel with the canvas when a panel moves it. */}
      <div ref={flat} className="absolute inset-0">
        {layout && <BookPlace layout={layout} />}
        {layout && !turns.drawn && !playing && <FlatBookFrame layout={layout} />}
        {layout && (
          <div className={turns.turning === null && !playing ? undefined : "invisible"}>
            {views.flatMap((first, age) => {
              const view = viewOf(first, layout.shown, count);
              const pages = [
                { index: view.left, rect: layout.left, spine: "right" as const },
                { index: view.right, rect: layout.right, spine: "left" as const },
              ];
              return pages.map(
                ({ index, rect, spine }) =>
                  index !== null &&
                  rect && (
                    <div
                      key={book.pages[index].id}
                      className={age ? "fading pointer-events-none" : undefined}
                      inert={age > 0}
                    >
                      <FlatPage
                        page={book.pages[index]}
                        number={index + 1}
                        rect={rect}
                        pixels={layout.page}
                        spine={spine}
                        editing={editing}
                        invite={!inUse && invited(book, index)}
                        tool={tools.tool === "write"}
                        draw={drawing && !age ? draw : undefined}
                        onDrawOn={(itemId) => drawOn(book.pages[index].id, itemId)}
                        Cropper={panels?.Cropper}
                      />
                    </div>
                  ),
              );
            })}
          </div>
        )}
      </div>
      {/* While a photo is cropped, the crop's plate stands where the bar would. */}
      {cutting && panels && <panels.CuttingTable item={cutting.item} seen={cutting.seen} onUse={applyCut} onClose={endCutting} />}
      {boxAt && editing.selection?.crop && panels && (
        <panels.CropPlate
          shape={editing.selection.crop.shape}
          zoom={zoomOf(editing.selection.crop.item, editing.selection.crop.natural)}
          most={zoomRange(editing.selection.crop.item, editing.selection.crop.natural).max}
          stand={phone ? null : byItem}
          onShape={editing.shapeCrop}
          onZoom={(zoom) => {
            const { item: cropped, natural } = editing.selection!.crop!;
            editing.cropTo(zoomedTo(cropped, natural, zoom));
          }}
          onCancel={editing.cancelCrop}
          onDone={() => editing.finish(true)}
        />
      )}
      {/* On a phone a panel from below stands where the bar would. */}
      {boxAt && actions && !(phone && (stands.section || stands.properties)) && !(editing.selection?.crop && panels) && (
        <ItemBar
          key={actions.item.id}
          actions={actions}
          detailed={stands.properties}
          onDetails={() => {
            if (stands.properties) return toProperties(false);
            editing.finish(true);
            openProperties("[data-details]");
          }}
          stand={phone ? null : byItem}
          room={`${room.left} ${room.right}`}
          Content={panels?.PlateContent}
          unreached={unreached}
          onPlate={() => setPlates(true)}
        />
      )}
      {boxAt && editing.selection?.overflow != null && (boxAt.index < count - 1 || count < MAX_PAGES) && (
        <div
          data-chrome
          data-controls
          className="carry-on"
          style={{
            left: within(boxAt.middle, 260),
            // Under the box; at the foot of a full page, across its edge, clear of the last line.
            top: Math.min(boxAt.item.bottom + 8, boxAt.rect.y + boxAt.rect.height - 12),
          }}
        >
          <Button
            variant="primary"
            className="px-4"
            onPointerDown={(event) => event.preventDefault()}
            onClick={tools.carryOn}
          >
            Continue on the next page
          </Button>
        </div>
      )}
      {/* What keys and buttons do to a box; drawn nowhere. */}
      <p role="status" aria-label="Item" className="sr-only">
        {editing.said}
      </p>
      {/* On a phone the styles stand above the bar while Write is in use. Where something is
          selected, its bar has that place. */}
      {phone && tools.tool === "write" && !(boxAt && actions) && panels && (
        <panels.StyleRow first={editing.nextStyle()} onTake={editing.chooseStyle} />
      )}
      {/* What the tool in use waits for, one line above the dock. */}
      <p role="status" aria-label="Tool" className="tool-line" style={{ left: room.left, right: room.right, bottom: room.bottom }}>
        {(tools.waiting || (drawing && draw.full)) && (
          <span className="plate">
            {drawing && draw.full
              ? "This page can hold no more drawing. Turn to another page."
              : tools.waiting === "draw"
                ? "Draw on the page."
                : tools.waiting === "keys"
                  ? "Press Enter to write on this page."
                  : `${touch ? "Tap" : "Click"} where you want to write.`}
          </span>
        )}
      </p>
      {layout && dock && createPortal(inDock, dock)}
      {beside ? createPortal(rightSide, beside) : rightSide}
    </div>
  );
}

/** Where the open book lies, said for the sky: the book itself is drawn in the scene, with no
    element of its own to be over (src/sky/sky.ts). */
function BookPlace({ layout }: { layout: Layout }) {
  const { x, y, width, height } = coverRect(layout);
  return <div data-book aria-hidden="true" className="pointer-events-none absolute" style={{ left: x, top: y, width, height }} />;
}
