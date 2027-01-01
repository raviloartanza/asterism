"use client";

/**
 * The closed book as a drawing, seen straight from the front (docs/ARCHITECTURE.md, Sky, cover,
 * scene): what the first paint shows. While it is unopened its stars are pressed into the
 * leather, each a button, and joining them is `joining.ts`; once it has gold it is the one
 * button that opens the book. The cover carries the figure and the title and nothing else
 * (PRD FR-08).
 */
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
  type RefObject,
} from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import { COVER_STARS, type Constellation, FIGURE_MAX, FIGURE_MIN, SQUARE } from "@/book/constellation";
import { titleLines } from "@/book/title";
import { coverScript } from "./first-paint";
import { createCover, type Cover, type Joining } from "./joining";
import { ARROWS, GLYPHS, placeOf, RIPPLES, starToward } from "./stars";

const { width: WIDTH, height: HEIGHT, figure: PLACE, title: LETTERING } = CLOSED_BOOK;
const SQUARE_ON_COVER = `translate(${PLACE.x} ${PLACE.y}) scale(${PLACE.side / SQUARE})`;
/** Where a star of the figure's square stands on the cover, for what is laid over it. */
const onCover = ({ x, y }: { x: number; y: number }) => ({
  left: `${((PLACE.x + (x * PLACE.side) / SQUARE) / WIDTH) * 100}%`,
  top: `${((PLACE.y + (y * PLACE.side) / SQUARE) / HEIGHT) * 100}%`,
});

type Set = { title: string; lines: string[]; scale: number };

/** One line, until the browser can tell how wide the letters are. */
const unmeasured = (title: string): Set => ({ title, lines: title ? [title] : [], scale: 1 });

function useTitleLines(title: string, lettering: RefObject<HTMLElement | null>) {
  const [set, setSet] = useState<Set>(() => unmeasured(title));

  useEffect(() => {
    const element = lettering.current;
    const context = title && element ? document.createElement("canvas").getContext("2d") : null;
    if (!context || !element) return;
    let gone = false;
    const font = `${LETTERING.size}px ${getComputedStyle(element).fontFamily}`;
    const measure = () => {
      if (gone) return;
      context.font = font;
      setSet({ title, ...titleLines(title, (text) => context.measureText(text).width, LETTERING.width) });
    };
    // Measured once the cover's typeface is there, or in its stand-in where it cannot be had.
    void (document.fonts?.load(font, title) ?? Promise.resolve()).then(measure, measure);
    return () => {
      gone = true;
    };
  }, [title, lettering]);

  return set.title === title ? set : unmeasured(title);
}

const noChanges = () => () => {};

export type ClosedBookHandle = Pick<
  Cover,
  "take" | "finish" | "settle" | "unfinish" | "show" | "frame" | "holds" | "gold" | "leaving" | "wave" | "flash" | "lettering" | "stands" | "passOn" | "handOver"
> & {
  /** Puts the keyboard on the book's button. */
  focus(): void;
  /** The keyboard on the star it would stand on. */
  focusStar(): void;
  /** Fetches the picture of the other mode, ahead of a change to it. */
  readyOther(): void;
};

export function ClosedBook({
  title,
  gold,
  busy = false,
  away = false,
  nonce,
  onOpen,
  onStar,
  onFinish,
  inScene,
  titleId,
  ref,
}: {
  title: string;
  /** Whether the cover has its figure; null before that is known, as in the first paint. */
  gold: boolean | null;
  /** The open book is on its way. */
  busy?: boolean;
  /** The book cannot be had here: it is there to be seen, and nothing on it can be pressed. */
  away?: boolean;
  /** The nonce of this response, for the script of the first paint. */
  nonce?: string;
  onOpen: () => void;
  onStar: (joining: Joining) => void;
  onFinish: (constellation: Constellation, gilded: Promise<void>, byScene: boolean) => void;
  /** Whether the gilding is to run in the leather of the 3D book (joining.ts). */
  inScene?: () => boolean;
  /** The id of the lettering, where what stands outside the book is described by the title. */
  titleId?: string;
  ref?: Ref<ClosedBookHandle>;
}) {
  const id = useId();
  const letteringId = titleId ?? `${id}-title`;
  const host = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const cover = useRef<Cover | null>(null);
  const lettering = useRef<HTMLSpanElement>(null);
  const { lines, scale } = useTitleLines(title, lettering);
  /** The one star the Tab key stops at. */
  const [stop, setStop] = useState(0);
  const [joined, setJoined] = useState<readonly number[]>([]);
  // The script is in the server's markup, and has run by the time React is here.
  const serverMarkup = useSyncExternalStore(noChanges, () => false, () => true);

  const told = useRef({ onStar, onFinish, inScene });
  useEffect(() => {
    told.current = { onStar, onFinish, inScene };
  });

  useEffect(() => {
    const made = createCover(host.current!, {
      onStar: (joining) => {
        setJoined(joining.joined);
        told.current.onStar(joining);
      },
      onFinish: (constellation, gilded, byScene) => told.current.onFinish(constellation, gilded, byScene),
      inScene: () => told.current.inScene?.() ?? false,
    });
    cover.current = made;
    return () => made.dispose();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      take: () => cover.current!.take(),
      finish: () => cover.current!.finish(),
      settle: () => cover.current!.settle(),
      unfinish: () => cover.current!.unfinish(),
      show: (constellation) => cover.current!.show(constellation),
      frame: () => cover.current!.frame(),
      holds: () => cover.current!.holds(),
      gold: (title) => cover.current!.gold(title),
      leaving: (title) => cover.current!.leaving(title),
      wave: () => cover.current!.wave(),
      flash: () => cover.current!.flash(),
      lettering: (title) => cover.current!.lettering(title),
      stands: (on, fade) => cover.current!.stands(on, fade),
      passOn: () => cover.current!.passOn(),
      handOver: () => cover.current!.handOver(),
      readyOther: () => {
        // The mode about to be left for: its picture, so that it is there when the sky turns.
        const other = document.documentElement.dataset.theme === "light" ? "--cover-night" : "--cover-day";
        const href = /url\(["']?([^"')]+)/.exec(getComputedStyle(host.current!).getPropertyValue(other))?.[1];
        if (href) new Image().src = href;
      },
      focus: () => opener.current?.focus({ preventScroll: true }),
      focusStar: () => host.current?.querySelector<HTMLElement>('.cover-button[tabindex="0"]')?.focus({ preventScroll: true }),
    }),
    [],
  );

  // Waited for, the cover says so (joining.ts).
  useEffect(() => {
    if (!busy) return;
    cover.current?.wait();
    return () => cover.current?.unwait();
  }, [busy]);

  const arrow = (from: number) => (event: KeyboardEvent) => {
    const way = ARROWS[event.key];
    if (!way) return;
    event.preventDefault();
    const to = starToward(from, way);
    setStop(to);
    buttons.current[to]?.focus();
  };

  return (
    <div
      ref={host}
      className="closed-book"
      inert={away}
      // Its figure is made or nearly: the waiting light is fetched before it is asked for.
      data-openable={gold === true || joined.length >= FIGURE_MIN || undefined}
      style={
        {
          "--cover-ratio": WIDTH / HEIGHT,
          "--height-share": CLOSED_BOOK.heightShare,
          "--width-share": CLOSED_BOOK.widthShare,
          "--title-across": LETTERING.x / WIDTH,
          "--title-at": LETTERING.y / HEIGHT,
          "--title-width": LETTERING.width / WIDTH,
          "--title-size": LETTERING.size / WIDTH,
          "--title-leading": LETTERING.leading,
          "--title-scale": scale,
          "--frame-left": CLOSED_BOOK.frame.left / WIDTH,
          "--frame-right": CLOSED_BOOK.frame.right / WIDTH,
          "--frame-top": CLOSED_BOOK.frame.top / HEIGHT,
          "--frame-bottom": CLOSED_BOOK.frame.bottom / HEIGHT,
        } as CSSProperties
      }
    >
      {/* The book's picture, and over it the 3D book once that has drawn itself. */}
      <span className="closed-book-frame" aria-hidden="true" suppressHydrationWarning />
      {/* The light from between its pages, while the opening is waited for. */}
      <span className="cover-seep" aria-hidden="true">
        <span className="cover-seep-clasp" />
      </span>
      <span className="closed-book-cover" aria-hidden="true">
        {/* The stars are pressed into the leather of the picture; here they catch the light. */}
        <svg className="cover-pressed" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} focusable="false">
          <defs>
            {Object.entries(GLYPHS).map(([magnitude, { outline, lit, half, shade }]) => (
              <Fragment key={magnitude}>
                <path id={`as-star-${magnitude}`} d={outline} />
                <g id={`as-cut-${magnitude}`}>
                  <path className="wall-lit" d={lit} />
                  <path className="wall-half" d={half} />
                  <path className="wall-shade" d={shade} />
                </g>
              </Fragment>
            ))}
            {/* Foil: broad soft reflections across the whole figure, and across each star. */}
            <linearGradient id="as-foil" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SQUARE} y2={SQUARE * 0.8}>
              {[0, 0.18, 0.34, 0.47, 0.62, 0.78, 0.9, 1].map((offset, at) => (
                <stop key={offset} offset={offset} className={`foil-stop-${at % 4}`} />
              ))}
            </linearGradient>
            {/* A reflection across one star, over its walls. */}
            <linearGradient id="as-sheen" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0.2" className="sheen-stop-0" />
              <stop offset="0.45" className="sheen-stop-1" />
              <stop offset="0.62" className="sheen-stop-2" />
              <stop offset="0.95" className="sheen-stop-3" />
            </linearGradient>
          </defs>
          <g transform={SQUARE_ON_COVER}>
            {/* Under the stars: a star is stamped where the lines meet. */}
            <g data-laid="" />
            {COVER_STARS.map(({ x, y, magnitude }, at) => (
              <g
                key={at}
                className="cover-star"
                data-star={at}
                data-at={`${x},${y}`}
                data-m={magnitude}
                transform={`translate(${x} ${y})`}
              >
                <g className="cover-star-open">
                  <use href={`#as-cut-${magnitude}`} />
                  <use href={`#as-cut-${magnitude}`} className="answer" />
                </g>
              </g>
            ))}
            {/* Filled by the script of the first paint and by the cover: React leaves it be. */}
            <g data-gold="" suppressHydrationWarning>
              {""}
            </g>
          </g>
        </svg>
        <span className="cover-light" />
        <svg className="cover-over" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} focusable="false">
          <g transform={SQUARE_ON_COVER}>
            <circle data-ring="" r="76" />
            <line data-reach="" />
            <line data-thread-shadow="" />
            <line data-thread="" />
            <g data-sparks="" />
          </g>
        </svg>
      </span>
      {/* A small light on every star that can still be joined, one after another sending out a
          ring (DESIGN.md, Effects: Stars that wait). Drawn and moved by the styles alone, so it
          is there with the first paint. */}
      <span className="cover-waits" aria-hidden="true" data-full={joined.length >= FIGURE_MAX || undefined}>
        {COVER_STARS.map((star, at) => (
          <span
            key={at}
            className="cover-wait"
            data-joined={joined.includes(at) || undefined}
            style={{ ...onCover(star), "--turn": RIPPLES.indexOf(at) } as CSSProperties}
          >
            <span className="cover-wait-ring" />
          </span>
        ))}
      </span>
      <span ref={lettering} id={letteringId} className="closed-book-title">
        {lines.map((line, at) => (
          <span key={at} data-line>
            {line}
          </span>
        ))}
      </span>
      <span className="cover-glint" aria-hidden="true" />
      <span className="cover-loupe" aria-hidden="true">
        <svg viewBox="-60 -60 120 120" focusable="false">
          <use href="#as-cut-1" />
        </svg>
      </span>
      <div className="cover-stars" role="group" aria-label="Stars on the cover" hidden={gold === true}>
        {COVER_STARS.map((star, at) => (
          <button
            key={at}
            ref={(button) => void (buttons.current[at] = button)}
            type="button"
            className="cover-button"
            style={onCover(star)}
            aria-label={`Star ${at + 1}, ${placeOf(star)}`}
            aria-describedby={joined.includes(at) ? `${id}-joined` : undefined}
            tabIndex={at === stop ? 0 : -1}
            onFocus={(event) => {
              setStop(at);
              // Not the focus a press leaves behind.
              if (event.target.matches(":focus-visible")) cover.current?.attend(at);
            }}
            onBlur={() => cover.current?.attend(-1)}
            onKeyDown={arrow(at)}
            onClick={() => cover.current?.press(at)}
          />
        ))}
        <span id={`${id}-joined`} hidden>
          Joined
        </span>
      </div>
      <button
        ref={opener}
        type="button"
        className="cover-open"
        hidden={gold === false}
        aria-label="Open the book"
        aria-describedby={title ? letteringId : undefined}
        aria-busy={busy || undefined}
        onClick={() => {
          if (!busy) onOpen();
        }}
      />
      {serverMarkup && (
        // A constant of ours, never a visitor's text. It reads numbers alone (first-paint.ts).
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: coverScript() }} />
      )}
    </div>
  );
}
