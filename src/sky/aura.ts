/**
 * The aura of the closed book (PRD FR-41; DESIGN.md, Effects: Aura): how strong it is for the
 * pages that were filled, what is kept of that beside the book for the first paint
 * (`asterism.stars` in localStorage), and how it goes from one strength to another. What it
 * looks like is reckoned where it is drawn (aura-shader.ts, sky.css). It is in the first load.
 */
import { MAX_PAGES } from "@/book/types";

export const AURA_KEY = "asterism.stars";

/** So many filled pages, and the share of its full strength there (DESIGN.md). */
const KNOTS = [1, 4, 12, 30, MAX_PAGES];
const LEVELS = [0.22, 0.45, 0.8, 0.92, 1];

/**
 * The curve through them that never falls and never jumps (Fritsch and Carlson): the strength
 * for each whole number of pages, from none to a full book.
 */
function curve() {
  const gap = (at: number) => KNOTS[at + 1] - KNOTS[at];
  const rise = (at: number) => (LEVELS[at + 1] - LEVELS[at]) / gap(at);
  const last = KNOTS.length - 1;
  const slopes = KNOTS.map((_, at) => {
    // At either end, on from the two stretches beside it; between, the harmonic mean of both.
    const [a, b] = at === 0 ? [0, 1] : at === last ? [last - 1, last - 2] : [at - 1, at];
    if (at === 0 || at === last) return Math.max(0, ((2 * gap(a) + gap(b)) * rise(a) - gap(a) * rise(b)) / (gap(a) + gap(b)));
    const [w, v] = [2 * gap(b) + gap(a), gap(b) + 2 * gap(a)];
    return (w + v) / (w / rise(a) + v / rise(b));
  });
  return Array.from({ length: MAX_PAGES + 1 }, (_, pages) => {
    if (pages === 0) return 0;
    const at = Math.max(0, KNOTS.findLastIndex((knot) => knot <= pages) - (pages === MAX_PAGES ? 1 : 0));
    const h = gap(at);
    const t = (pages - KNOTS[at]) / h;
    const u = 1 - t;
    const level =
      LEVELS[at] * u * u * (1 + 2 * t) +
      LEVELS[at + 1] * t * t * (3 - 2 * t) +
      h * t * u * (slopes[at] * u - slopes[at + 1] * t);
    return Math.round(level * 1e6) / 1e6;
  });
}
const STRENGTHS = curve();

/** How strong the aura is for so many filled pages, 0 (none) to 1. */
export const auraStrength = (pages: number) => STRENGTHS[Math.min(MAX_PAGES, Math.max(0, Math.floor(pages)))];

/** The count of the last visit, or nothing: what stands in storage is not taken on trust. */
export function readFilled(): number | null {
  try {
    const stored = localStorage.getItem(AURA_KEY) ?? "";
    return /^\d{1,2}$/.test(stored) && +stored <= MAX_PAGES ? +stored : null;
  } catch {
    return null;
  }
}

export function rememberFilled(pages: number) {
  try {
    localStorage.setItem(AURA_KEY, String(pages));
  } catch {
    // The browser refuses storage: the next visit learns the count from the book.
  }
}

/**
 * The first paint: how strong the aura of the last visit was, told to the styles (`--aura`)
 * before anything is shown. It runs as source text in the page, so it uses nothing from
 * outside itself.
 */
function startAura(key: string, strengths: number[]) {
  let stored = "";
  try {
    stored = localStorage.getItem(key) ?? "";
  } catch {
    return;
  }
  const strength = /^\d{1,2}$/.test(stored) ? strengths[Number(stored)] : 0;
  if (strength) document.documentElement.style.setProperty("--aura", String(strength));
}

export const auraScript = () =>
  `(${startAura})(${JSON.stringify(AURA_KEY)}, ${JSON.stringify(STRENGTHS.map((level) => Math.round(level * 1000) / 1000))})`;

/** What the sky is told of the aura, in every frame. */
export type Aura = {
  /** 0 (none) to 1. */
  strength: number;
  /** Seconds since its deep breath began; -1 when it draws none. */
  breath: number;
  /** How far it has lifted off as a new book is started, 0 to 1. */
  lift: number;
};

/** The deep breath on closing a book that gained filled pages (DESIGN.md), ms. */
export const DEEP = 1400;

/** Takes the aura from one strength to another: the sky tells it the time that passes. */
export function makeAura() {
  const now: Aura = { strength: 0, breath: -1, lift: 0 };
  let from = 0;
  let aim = 0;
  let age = 0;
  let over = 0;
  /** Toward `strength`, there in `ms`; 0, at once. */
  const to = (strength: number, ms: number) => {
    // Flown off with the old book, or on its way: nothing of it is seen to fade.
    const gone = now.lift > 0;
    now.lift = 0;
    if (ms <= 0 || gone) {
      aim = now.strength = strength;
      over = 0;
      now.breath = -1;
      return;
    }
    if (strength === aim) return;
    [from, aim, age, over] = [now.strength, strength, 0, ms];
  };
  return {
    now,
    to,
    /** One deep breath, at whose end it stands at `strength`. */
    deep(strength: number) {
      to(strength, DEEP);
      now.breath = 0;
    },
    lift(share: number) {
      now.lift = Math.max(now.lift, Math.min(1, share));
    },
    /** `dt` ms have passed. */
    step(dt: number) {
      if (over) {
        age += dt;
        const t = Math.min(1, age / over);
        now.strength = from + (aim - from) * t * t * (3 - 2 * t);
        if (t === 1) over = 0;
      }
      if (now.breath >= 0 && (now.breath += dt / 1000) >= DEEP / 1000) now.breath = -1;
    },
    moving: () => over > 0 || now.breath >= 0,
  };
}
