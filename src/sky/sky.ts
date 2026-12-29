/**
 * The sky of the first paint, made to live (docs/ARCHITECTURE.md, The living sky): a canvas
 * takes the drawn chart's place and runs the sky's clock. This file decides what the sky is
 * doing at each moment: how fast its time goes, whether it is night or day or the sun is
 * between, where the pointer or a finger has drawn its depths and stirred it, how far behind
 * the open book it is, when it surges with the book, when a race sets off or the whirl runs,
 * and when a comet, the rays from behind a cloud, or a group of birds is due. All of it is
 * written into one `Frame`,
 * which the canvas draws and nothing else (canvas.ts); its code comes after the first paint.
 */
import { birdsAt, groupOf, openGap, pairAfter, raysAt, RAYS_LAST, RAYS_WAIT, SECOND } from "./moments";
import { RING_LASTS, turnSun, WAVE_BY_DAY, WAVE_LASTS, WAVE_LEAP } from "./sun";
import { aFlow, aStream, push, readStream, tear, type Flow } from "./run";
import { aStirred, makeHand, type Stirred } from "./hand";
import { makeJudge, type Verdict } from "./judge";
import { aLaps, quietComets, type Laps } from "./laps";
import { surgeSpeed, surgeWay } from "./motion";
import type { Box } from "./time";

/** A group of birds: which, how long since it set out, s, below 0 for none, how strongly it is
    let be seen, 0 to 1, how long it is in sight, and whether it is one of the list, a few that
    pass behind the open book, or a flock the great wave broke out of the clouds. */
export type Group = { k: number; age: number; strength: number; lasts: number; kind: "list" | "few" | "burst" };

/** A burst of rays: which in their list, how long since it was due, s, below 0 for none, how
    strongly it is let stand, 0 to 1, and how long after it was due the day's painter found its
    cloud, s, which the painter writes here. */
export type Burst = { k: number; age: number; strength: number; wait: number };

/** All the canvas needs to draw one moment. One object, written over for every frame. */
export type Frame = {
  /** The sky's own time, seconds: what turns, twinkles, and laps by it. */
  time: number;
  /** The dust's arms', the haze's, and the clouds', which waits while the book moves. */
  mist: number;
  /** Where the depths are drawn to, as a pointer's place from the window's middle. */
  x: number;
  y: number;
  /** 0 before the closed book to 1 behind the open one. */
  dim: number;
  /** 0 as the canvas takes over, when it shows the stars the drawing did, to 1 once it has
      grown their trails. */
  woken: number;
  /** How many surges of the sky are behind it: each carries every star on (motion.ts). */
  surged: number;
  /** How fast a surge is carrying the sky on, 0 to 1: by day the wisps are drawn out by it. */
  stretch: number;
  /** How far the night's trails are drawn out by it, in surges (tail.ts). It grows no faster
      than the surge carries the stars, so that no far end runs back. */
  trailing: number;
  /** The clock of the fields of blue, s: the sky's time, which a surge pushes on. It runs on
      while a book moves, and stands where the sky is held. */
  drift: number;
  /** The book is moving: the haze holds its frame. */
  busy: boolean;
  /** The closed book lies still before the sky: what it covers need not be painted. */
  covered: boolean;
  /** The races and comets that are running. */
  laps: Laps;
  /** The flashes where races set off: x, y, and strength, twice. */
  flash: Float32Array;
  /** Seconds since the light set out over all the stars; -1 when none has. */
  wave: number;
  /** That light is the quick ring of a later opening, not the great wave. */
  small: boolean;
  /** The boxes of up to four texts, CSS px: left, top, right, bottom. */
  hush: Float32Array;
  /** What the hand does to the trails and the dust, or to the clouds. */
  hand: Stirred;
  /** 0 by night and 1 by day; between, the sun is rising or setting. */
  day: number;
  /** The sky is to stand: by day a click only thins the cloud and brightens it. */
  calm: boolean;
  /** By day: the runs of the whirl and the gaps torn in it (run.ts). */
  flow: Flow;
  /** The rays from behind a cloud (moments.ts), two bursts at most. */
  rays: readonly [Burst, Burst];
  /** The groups of birds in the air, two at most. */
  birds: readonly [Group, Group];
  /** The boxes of the texts, which no bird flies over. */
  keeps: readonly Box[];
  /** Those and the solid things before the sky (the dock, a plate), which no ray stands under. */
  clear: readonly Box[];
};

export type SkyCanvas = {
  element: HTMLCanvasElement;
  /** Its size in CSS pixels. */
  size(): { width: number; height: number };
  /** The window, or the plate's colours, changed. */
  layout(): void;
  draw(frame: Frame): void;
  /** Sets off a race round this place. */
  race(laps: Laps, x: number, y: number, time: number, surged: number): void;
  /** Makes a comet of one of the running stars, `k` being how many there were, clear of `keeps`;
      gives the seconds until the next is due. */
  comet(laps: Laps, k: number, time: number, surged: number, open: boolean, keeps: readonly Box[]): number;
  /** Whether all of what it is to draw is made: the day's clouds take a while. */
  ready(): boolean;
  /** Whether something of the day is still coming up or going, so that frames are wanted. */
  fading(): boolean;
  /** One step less for the sky that is asked for; false when none is left that would change it. */
  lower(): boolean;
  /** Takes back the last step. */
  raise(): void;
  /** The step it draws at, and whether the processor draws, which has a sky of its own. */
  quality(): { step: number; software: boolean };
  dispose(): void;
};

export type Told = { lost(): void; restored(): void };

/** Fetches the canvas and its code; null where the machine has no WebGL 2. */
export type MakeCanvas = (host: HTMLElement, told: Told) => Promise<SkyCanvas | null>;

export type Sky = {
  /** While held, the depths follow neither pointer nor finger. */
  hold(held: boolean): void;
  /** How far behind the open book the sky is, 0 to 1. A jump is eased. */
  dim(share: number): void;
  /** While the book moves, the sky gives way to it. */
  busy(busy: boolean): void;
  /** The closed book has left its place, as a new one comes, or is back in it. */
  vacate(vacated: boolean): void;
  /** Light runs out from the book over all the stars (after the gilding). */
  wave(small?: boolean): void;
  /** Whether a wave would go out: not where the sky stands, or has nothing to draw with. */
  waves(): boolean;
  dispose(): void;
};

/** Holding the sky still, and letting it go, take this long, ms. */
const STILL = 500;
/** The trails grow out of the stars over this long once the canvas has taken over, ms. */
const WAKES = 2000;
/** How long the depths take to come most of the way to the pointer, ms. */
const SOFT = 220;
/** The least time from the closed book's sky to the open one's, ms: a jump is eased. */
const DIMS = 300;
/** Behind the open book the sky goes at this share of its speed. */
const SLOWED = 0.5;
/** Half the frames of a screen: enough while the book moves, and at rest behind it, ms. */
const HALF = 1000 / 30;
/** A change of the dimming this great in one step is a jump, not a movement to surge with. */
const JUMP = 0.2;
/** A closing surges this much as strongly as an opening. */
const CLOSING = 0.6;
/** A whole surge pushes the fields of blue on by so many seconds of their drift. */
const PUSHED = 6;
/** How long the trails take to be drawn out or let go, ms: a movement turned back jerks none. */
const STRETCHES = 150;
/** The light over all the stars is over this long after it sets out, s. */
/** A flash where a race sets off is gone this soon, ms. */
const FLASH = 400;
/** The first comet comes this long after the sky wakes, s. */
const FIRST_COMET = 3;
/** A gap torn by a finger is shorter than one by a pointer, px. */
const TAPPED = 180;
/** Behind the open book the whirl runs this share as far. */
const BENT = 1 / 3;
/** A moment that is taken from the sky is gone this soon, ms: it gives way, and is not cut off. */
const GIVES = 900;
/** How often the texts are looked for again by day, ms: they come and go with the page. */
const LOOKS = 500;
/** A pointer or a finger on these is meant for them. */
const NOT_THE_SKY =
  ".closed-book, .closed-book-cover, .joining, [data-chrome], [data-controls], [data-item], [data-keep-clear], " +
  "dialog, [popover], button, a, input, textarea, select, label, [contenteditable]";
/** Where the visitor writes: nothing on the sky answers meanwhile. */
const WRITING = "textarea, [contenteditable]:not([contenteditable=false]), input:not([type]), input[type=text], input[type=search]";
/** A press that travels further than this, px, or lasts longer, ms, is not a click. */
const CLICK = { travels: 10, lasts: 600 };
/** How far round a finger the sky is stirred, px; round a pointer, the hand's own reach. */
const FINGER = 90;
/** Groups of birds that are of no list are numbered from here. */
const STRAY = 10_000;
/** How long the few behind the open book, and the flock out of the great wave, are in sight, s. */
const FEW_LAST = 11;
const BURST_LASTS = 7;
/** The last bird of a group is at most this far behind the first, s. */
const BEHIND_FIRST = 1.2;

const load: MakeCanvas = async (host, told) => {
  // After everything the first paint needs: the page is here, and the machine idle.
  if (document.readyState !== "complete")
    await new Promise((done) => addEventListener("load", done, { once: true }));
  await new Promise((done) =>
    window.requestIdleCallback ? window.requestIdleCallback(done, { timeout: 1500 }) : setTimeout(done, 200),
  );
  return (await import("./canvas")).makeCanvas(host, told);
};

const approach = (from: number, to: number, by: number) =>
  from < to ? Math.min(to, from + by) : Math.max(to, from - by);

const smooth = (t: number) => t * t * (3 - 2 * t);

/** `tell`: the staging readout's line of the sky, said as it changes; null once it is gone. */
export function createSky(host: HTMLElement, make: MakeCanvas = load, tell?: (said: string | null) => void): Sky {
  const root = document.documentElement;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const hand = makeHand();
  const state: Frame = {
    time: 0,
    mist: 0,
    x: 0,
    y: 0,
    dim: 0,
    woken: 0,
    surged: 0,
    stretch: 0,
    trailing: 0,
    drift: 0,
    busy: false,
    covered: false,
    laps: aLaps(),
    flash: new Float32Array(6),
    wave: -1,
    small: false,
    hush: new Float32Array(16),
    hand: aStirred(),
    day: 0,
    calm: false,
    flow: aFlow(),
    rays: [
      { k: 0, age: -1, strength: 0, wait: 0 },
      { k: 0, age: -1, strength: 0, wait: 0 },
    ],
    birds: [
      { k: 0, age: -1, strength: 0, lasts: 0, kind: "list" },
      { k: 0, age: -1, strength: 0, lasts: 0, kind: "list" },
    ],
    keeps: [],
    clear: [],
  };
  const stream = aStream();
  let canvas: SkyCanvas | null = null;
  let live = false;
  let gone = false;

  // The clock, and what bears on it.
  let go = 0;
  let dimTo = 0;
  /** The dimming is told step by step, as a movement does. */
  let stepped = false;
  let held = false;
  let toX = 0;
  let toY = 0;
  let finger: { x: number; y: number } | null = null;
  /** Whether the closed book is gone from its place. */
  let vacated = false;
  // The hand on the sky: whether it still changes anything, and the press that may be a click.
  let stirring = false;
  let elsewhere = false;
  let press: { x: number; y: number; at: number } | null = null;

  // The frames.
  let frame = 0;
  let last = 0;
  let drawn = 0;
  let drawnDim = 0;
  const judge = makeJudge();
  /** What was last said of the frames. */
  let said: Verdict | null = null;

  // What happens on the sky: the comets, the flashes of the races, the light after the gilding.
  let due = FIRST_COMET;
  let comets = 0;
  const lit = [-Infinity, -Infinity];
  let flashes = 0;
  let waved = -Infinity;

  // By day: the next rays and the next group of birds, each in its list, and when they are due;
  // behind the open book the birds come by a clock of their own.
  let nextRays = 0;
  let raysDue = raysAt(0);
  /** A second burst that is to follow the last: its place in the list, and when. */
  let pairK = 0;
  let pairDue = Infinity;
  /** When each burst that stands came: kept, so that no frame works it out anew. */
  const raysBegan = [0, 0];
  let nextBirds = 0;
  let birdsDue = birdsAt(0);
  let opened = openGap(0);
  let passed = 0;
  /** Groups that are of no list: behind the book, and out of the wave. */
  let strays = 0;
  let software = false;
  let looked = 0;

  /** The dimming last written for the styles, and the sun. */
  let shaded = 0;
  let sunned = 0;

  const still = () => calm.matches || root.hasAttribute("data-sky-still");
  /** 1 where the plate asks for the day. */
  const sunTo = () => (root.dataset.theme === "light" ? 1 : 0);
  /**
   * While the sun moves, up or down. Rising, the styles keep the night under the canvas, which
   * fades it out; either way they part the name from the sky that is changing behind it.
   */
  const mark = () => {
    host.toggleAttribute("data-sun", state.day !== sunTo());
    // How far the sun is up, for what is the styles' to fade with it.
    if (state.day === sunned) return;
    sunned = state.day;
    // On the stage round the plate, where the cover's light reads it too (cover.css).
    (host.parentElement ?? host).style.setProperty("--sky-sun", String(Math.round(state.day * 1000) / 1000));
  };
  /** Whether anything is left to move. */
  const moving = () =>
    !still() ||
    go > 0 ||
    state.woken < 1 ||
    state.dim !== dimTo ||
    state.stretch > 0 ||
    stirring ||
    state.wave >= 0 ||
    canvas?.ready() === false ||
    canvas?.fading() === true ||
    // Rays that are giving way, in a sky that has come to stand.
    (still() && (state.rays[0].age >= 0 || state.rays[1].age >= 0));

  /** For the styles: what is not the canvas's to dim. */
  const shade = (dim: number) => {
    if (dim === shaded) return;
    shaded = dim;
    host.style.setProperty("--sky-dim", String(dim));
  };

  /** The boxes of what matches, as the page stands now, in the sky's own pixels. */
  const boxes = (selector: string): Box[] => {
    const from = host.getBoundingClientRect();
    return Array.from(document.querySelectorAll(selector), (element) => {
      const box = element.getBoundingClientRect();
      return [box.left - from.left, box.top - from.top, box.right - from.left, box.bottom - from.top] as const;
    }).filter(([left, top, right, bottom]) => right > left && bottom > top);
  };
  /** Where the texts stand: no racing star burns through one, and no bird flies over one. */
  const hush = () => {
    state.hush.fill(0);
    const texts = boxes("[data-keep-clear]:not([data-solid])");
    texts.slice(0, 4).forEach((box, at) => state.hush.set(box, at * 4));
    state.keeps = texts;
    state.clear = boxes("[data-keep-clear]");
  };

  /** A comet when one is due: none while stars are being joined, nor in a sky that stands. */
  const comet = (dt: number) => {
    if (still() || state.busy || (held && dimTo === 0) || state.day > 0) return;
    due -= dt / 1000;
    if (due > 0) return;
    hush();
    const keeps = boxes(".closed-book, .closed-book-cover, [data-keep-clear]");
    due = canvas!.comet(state.laps, comets++, state.time, state.surged, dimTo > 0, keeps);
  };

  /** A burst breaks out, where one of the two places is free; false where none is. */
  const breakOut = (k: number, due: number) => {
    const at = state.rays[0].age < 0 ? 0 : 1;
    const burst = state.rays[at];
    if (burst.age >= 0) return false;
    raysBegan[at] = due;
    burst.k = k;
    burst.age = state.time - due;
    burst.strength = 1;
    // The day's painter says when it found the cloud; until then, as late as that can be.
    burst.wait = RAYS_WAIT;
    return true;
  };

  /** The rays from behind a cloud (moments.ts): they come at their times where the sky is the
      day's own, and give way softly where the sky is taken from them. Ones whose time passes
      otherwise are let go. */
  const rays = (dt: number) => {
    // Not behind the book or while its stars are joined, nor where the sky stands, or is drawn
    // by a processor.
    const stays = !still() && !software && !dimTo && !held;
    for (let at = 0; at < 2; at++) {
      const burst = state.rays[at];
      if (burst.age < 0) continue;
      burst.age = state.time - raysBegan[at];
      burst.strength = approach(burst.strength, stays ? 1 : 0, dt / GIVES);
      // Its place is free once it has stood its time, from when its cloud was found (rays.ts).
      if (burst.age >= RAYS_LAST + burst.wait || !burst.strength) burst.age = -1;
    }
    const may = stays && state.day === 1 && !state.dim && state.woken === 1 && !state.busy;
    while (state.time >= raysDue) {
      if (may && breakOut(nextRays, raysDue)) {
        const after = pairAfter(nextRays);
        if (after) {
          pairK = SECOND + nextRays;
          pairDue = raysDue + after;
        }
      }
      raysDue = raysAt(++nextRays);
    }
    if (state.time >= pairDue) {
      if (may) breakOut(pairK, pairDue);
      pairDue = Infinity;
    }
  };

  /** A group of birds sets out, in the place of the one longest in the air. */
  const setOut = (k: number, lasts: number, kind: Group["kind"]) => {
    const [one, other] = state.birds;
    const group = one.age < 0 || (other.age >= 0 && one.age > other.age) ? one : other;
    group.k = k;
    group.age = 0;
    group.strength = 1;
    group.lasts = lasts;
    group.kind = kind;
    hush();
  };

  /** The birds: each group flies its way and is gone; a new one sets out when it is due, a few
      behind the open book, and none while stars are being joined. In a sky that stands they
      stay where they are. */
  const birds = (dt: number) => {
    const joining = held && !dimTo;
    const standing = still();
    for (let at = 0; at < 2; at++) {
      const group = state.birds[at];
      if (group.age < 0) continue;
      if (!standing) group.age += dt / 1000;
      group.strength = approach(group.strength, joining ? 0 : 1, dt / GIVES);
      // The last of a group is a little behind the first.
      if (group.age > group.lasts + BEHIND_FIRST || !group.strength) group.age = -1;
    }
    if (standing) return;
    // By night none sets out; one under way goes down with the sun.
    const day = state.day === 1 && state.woken === 1;
    if (dimTo) {
      opened -= dt / 1000;
      if (opened > 0) return;
      opened = openGap(++passed);
      if (day && sunTo()) setOut(STRAY + strays++, FEW_LAST, "few");
      return;
    }
    while (state.time >= birdsDue) {
      if (day && !held && !state.busy) setOut(nextBirds, groupOf(nextBirds, false).lasts, "list");
      birdsDue = birdsAt(++nextBirds);
    }
  };

  /** The surge that goes with the book (motion.ts): ahead for good, and never back. */
  const surge = (from: number, dt: number) => {
    let drawnOut = 0;
    let carried = 0;
    if (state.dim !== from && stepped && !still()) {
      const closing = state.dim < from;
      const before = closing ? 1 - from : from;
      const now = closing ? 1 - state.dim : state.dim;
      const share = closing ? CLOSING : 1;
      carried = share * (surgeWay(now) - surgeWay(before));
      state.surged += carried;
      // The fields are carried too, less than the stars before them.
      state.drift += carried * PUSHED;
      drawnOut = share * surgeSpeed(now);
    }
    state.stretch = approach(state.stretch, drawnOut, dt / STRETCHES);
    state.trailing = Math.min(approach(state.trailing, drawnOut, dt / STRETCHES), state.trailing + carried);
  };

  const report = () => {
    if (!tell || !canvas) return;
    const { step, software } = canvas.quality();
    const rate = still() ? "still" : `${said ? Math.round(1000 / said.pace) : "–"} fps`;
    const sky = software ? "software" : `step ${step}`;
    tell([rate, sky, said?.held && "held screen", said?.taken && "step taken back"].filter(Boolean).join(" · "));
  };

  /** The wave that was out is over: the great one leaves every star a little ahead, where it
      had brought them. */
  const settled = () => {
    if (waved > -Infinity && !state.small) state.surged += WAVE_LEAP;
    waved = -Infinity;
  };

  const draw = (now: number) => {
    stirring = hand.read(now, state.dim, state.hand, state.day > 0.5);
    state.covered = !vacated && !state.busy && dimTo === 0 && state.dim === 0 && state.stretch === 0;
    for (let at = 0; at < 2; at++) {
      const left = Math.max(0, 1 - (now - lit[at]) / FLASH);
      state.flash[at * 3 + 2] = left * left;
      if (left > 0) stirring = true;
    }
    state.wave = (now - waved) / 1000;
    if (state.wave > (state.small ? RING_LASTS : state.day > 0 ? WAVE_BY_DAY : WAVE_LASTS)) {
      settled();
      state.wave = -1;
    }
    if (readStream(stream, now, state.flow)) stirring = true;
    state.calm = still();
    drawn = now;
    drawnDim = state.dim;
    canvas!.draw(state);
  };

  /** What the judge says of the frames (judge.ts), done. A step down is a trial. */
  const weigh = (interval: number, now: number) => {
    // While the book moves, the sky rests behind it, the sun rises or sets, or something of the
    // sky is still being made or fading in, the frames are not the sky's own.
    const own = !state.busy && state.dim === 0 && state.woken === 1 && (state.day === 0 || state.day === 1);
    if (!own || !canvas!.ready() || canvas!.fading()) return judge.rest();
    const verdict = judge.frame(interval);
    if (!verdict) return;
    said = verdict;
    if (verdict.act === "lower" && !canvas!.lower()) judge.stay();
    else if (verdict.act === "raise") canvas!.raise();
    // A canvas made anew is empty: drawn again before the browser shows it.
    if (verdict.act) draw(now);
    report();
  };

  const step = (now: number) => {
    frame = 0;
    const interval = last ? now - last : 16;
    const dt = Math.min(100, interval);
    last = now;

    go = approach(go, still() ? 0 : 1, dt / STILL);
    // By day it wakes only once its clouds are made: they part from the middle.
    if (state.woken > 0 || canvas!.ready()) state.woken = approach(state.woken, 1, dt / (still() ? STILL : WAKES));
    state.day = still() ? sunTo() : turnSun(state.day, sunTo(), dt);
    mark();
    const from = state.dim;
    state.dim = approach(state.dim, dimTo, dt / DIMS);
    surge(from, dt);
    comet(dt);
    rays(dt);
    birds(dt);
    if (state.day > 0 && now - looked >= LOOKS) {
      looked = now;
      hush();
    }
    const rate = smooth(go) * (1 - (1 - SLOWED) * state.dim);
    state.time += (rate * dt) / 1000;
    if (!state.busy) state.mist += (rate * dt) / 1000;
    state.drift += (rate * dt) / 1000;

    if (!held && dimTo === 0 && !still()) {
      const share = 1 - Math.exp(-dt / SOFT);
      state.x = Math.abs(toX - state.x) < 0.002 ? toX : state.x + (toX - state.x) * share;
      state.y = Math.abs(toY - state.y) < 0.002 ? toY : state.y + (toY - state.y) * share;
    }
    shade(state.dim);

    const resting = state.dim === 1 && drawnDim === 1 && !stirring;
    // The sky gives way while the book moves, but where a graphics chip draws it: to the great
    // wave, which crosses fast just then, and by day to its own movement with the book. Both are
    // seen to step under the moving book at half the rate.
    const sweeping = !software && (waved > -Infinity || (state.day > 0 && (state.dim !== drawnDim || state.stretch > 0)));
    if (!((state.busy && !sweeping) || resting) || now - drawn >= HALF - 2 || !moving()) draw(now);
    weigh(interval, now);
    wake();
  };

  const wake = () => {
    if (frame || !live || document.hidden || !moving()) return;
    frame = requestAnimationFrame(step);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    judge.rest();
  };
  /** Something it is drawn by changed: seen at once, also where nothing moves. */
  const again = () => {
    if (!live) return;
    draw(performance.now());
    wake();
  };

  const take = () => {
    if (!canvas) return;
    ({ software } = canvas.quality());
    // A sky that stands, and one come back to from the open book, has its trails already.
    if (still() || dimTo > 0) state.woken = 1;
    // The plate is as it is found: the sun neither rises nor sets.
    state.day = sunTo();
    mark();
    hush();
    draw(performance.now());
    live = true;
    host.setAttribute("data-live", "");
    // On a graphics chip the canvas draws the fields of blue: the styles' own give way.
    host.toggleAttribute("data-fields", !software);
    report();
    wake();
  };

  /* ——— The hand on the sky ——— */

  /** Whether the point is over the sky itself: on no control, and on neither book. */
  const onSky = (target: EventTarget | null, x: number, y: number) => {
    if (!(target instanceof Element) || target.closest(NOT_THE_SKY)) return false;
    // The open book is in the scene, with no element of its own under the pointer.
    for (const book of document.querySelectorAll("[data-book]")) {
      const { left, top, right, bottom } = book.getBoundingClientRect();
      if (x >= left && x <= right && y >= top && y <= bottom) return false;
    }
    return true;
  };
  /** Not while the visitor writes, holds something, or joins stars (held, with no book open). */
  const answers = () => !elsewhere && !(held && dimTo === 0) && !document.activeElement?.matches(WRITING);
  /** Whether a click would close something that lies over the page. */
  const dismisses = () => {
    // The dock's theme modes are one: a press elsewhere only brings the dock back.
    return document.querySelector("dialog[open], .side-panel, .theme-modes") !== null;
  };
  const stirred = () => {
    stirring = true;
    // Where nothing moves by itself, the frames that show the hand are asked for here.
    wake();
  };
  const leave = () => {
    if (hand.off(performance.now())) stirred();
  };
  const stir = (target: EventTarget | null, x: number, y: number, reach?: number) => {
    if (!answers() || !onSky(target, x, y)) return leave();
    const from = host.getBoundingClientRect();
    hand.rest(still());
    hand.over(x - from.left, y - from.top, performance.now(), reach);
    stirred();
  };

  const pressed = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const sky = onSky(event.target, event.clientX, event.clientY);
    // What was taken up elsewhere (an item, a page's corner, a star) is held until let go.
    elsewhere = !sky;
    press = sky && answers() && !state.busy && !dismisses() ? { x: event.clientX, y: event.clientY, at: performance.now() } : null;
    if (elsewhere) leave();
  };
  const released = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    elsewhere = false;
    const now = performance.now();
    const click =
      press &&
      event.type === "pointerup" &&
      now - press.at < CLICK.lasts &&
      Math.hypot(event.clientX - press.x, event.clientY - press.y) < CLICK.travels;
    press = null;
    // In a sky that stands, the hand's light is all the answer at night (hand.ts); by day the
    // cloud under a click thins all the same.
    if (!click || !live || (still() && !sunTo())) return;
    const from = host.getBoundingClientRect();
    const [x, y] = [event.clientX - from.left, event.clientY - from.top];
    hush();
    if (sunTo()) {
      // A sky that is to be calm only thins where it was clicked.
      if (!still()) push(stream, x, y, now, dimTo > 0 ? BENT : 1);
      tear(stream, x, y, now, event.pointerType === "touch" ? TAPPED : undefined);
    } else {
      canvas!.race(state.laps, x, y, state.time, state.surged);
      const slot = flashes++ % 2;
      state.flash.set([x, y], slot * 3);
      lit[slot] = now;
    }
    stirred();
  };
  /** The pointer has left the window. */
  const out = (event: PointerEvent) => {
    if (!event.relatedTarget && event.pointerType !== "touch") leave();
  };

  const follow = (event: PointerEvent) => {
    // Hovering is for a screen that has it; a finger is followed by its own events (`touched`).
    if (event.pointerType === "touch" || !fine.matches) return;
    stir(event.target, event.clientX, event.clientY);
    if (calm.matches) return;
    toX = event.clientX / innerWidth - 0.5;
    toY = event.clientY / innerHeight - 0.5;
    wake();
  };

  const touched = (event: TouchEvent) => {
    const point = event.touches[0];
    if (event.type === "touchstart") {
      const onto = !onSky(event.target, point.clientX, point.clientY);
      finger = !onto && event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      if (finger) stir(event.target, point.clientX, point.clientY, FINGER);
      return;
    }
    if (!finger) return;
    if (event.type === "touchmove" && event.touches.length === 1) {
      stir(event.target, point.clientX, point.clientY, FINGER);
      if (calm.matches) return;
      // The depths go with the finger, so a pointer would stand the other way.
      toX = -(point.clientX - finger.x) / innerWidth;
      toY = -(point.clientY - finger.y) / innerHeight;
    } else {
      finger = null;
      toX = toY = 0;
      leave();
    }
    wake();
  };

  // The chart is as large as the book, which the window alone does not say: the dock lays itself
  // into a page it is too tall for (ui/dock.tsx), and the book grows, after the window was looked at.
  const chart = host.querySelector(".sky-depth > svg");
  const wide = () => chart?.getBoundingClientRect().width ?? 0;
  /** The chart's width as the sky was last laid by it. */
  let laid = wide();
  const resized = () => {
    laid = wide();
    if (!live) return;
    canvas!.layout();
    hush();
    again();
  };

  const shown = () => {
    if (document.hidden) {
      hand.clear();
      return rest();
    }
    wake();
  };
  const moved = () => {
    // Pressed to hold still, the depths stay as they are; asked for calm, they also go home.
    if (calm.matches) toX = toY = state.x = state.y = 0;
    report();
    again();
  };
  const changed = new MutationObserver((records) => {
    if (records.some((record) => record.attributeName === "data-theme") && live) {
      // Where the sky is to stand it changes at once, and the styles cross-fade.
      if (still()) state.day = sunTo();
      // A step still on trial was the other sky's: it is taken back, and nothing is concluded.
      if (judge.abandon()) canvas!.raise();
      // Before the colours are read again: a rising sun has the night's under it.
      mark();
      canvas!.layout();
      again();
      report();
    }
    if (records.some((record) => record.attributeName === "data-sky-still")) report();
    wake();
  });
  changed.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-sky-still"] });

  addEventListener("pointermove", follow, { passive: true });
  // Heard before the page's own handlers, which may take the press from the document.
  addEventListener("pointerdown", pressed, { capture: true, passive: true });
  addEventListener("pointerup", released, { capture: true, passive: true });
  addEventListener("pointercancel", released, { capture: true, passive: true });
  addEventListener("pointerout", out, { passive: true });
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const)
    addEventListener(type, touched, { passive: true });
  addEventListener("resize", resized);
  const sizes = window.ResizeObserver
    ? new ResizeObserver(() => {
        const now = wide();
        if (now && now !== laid) resized();
      })
    : null;
  if (chart) sizes?.observe(chart);
  document.addEventListener("visibilitychange", shown);
  calm.addEventListener("change", moved);
  // What the texts keep clear of moves with the fonts as they arrive.
  void document.fonts?.ready.then(() => {
    if (!live) return;
    hush();
    again();
  });

  const told: Told = {
    lost() {
      live = false;
      host.removeAttribute("data-live");
      host.removeAttribute("data-fields");
      host.removeAttribute("data-sun");
      rest();
    },
    restored: take,
  };

  void make(host, told).then(
    (made) => {
      if (gone) return made?.dispose();
      if (!made) {
        root.dataset.sky = "none";
        // The sky stands, and is whole all the same: the drawing gets its trails.
        return void import("./still").then((still) => (gone ? undefined : still.standTrails(host, !fine.matches)));
      }
      canvas = made;
      // Under the wash round the book, as the drawing lies.
      host.insertBefore(made.element, host.querySelector(".sky-quiet"));
      take();
    },
    () => void (gone || (root.dataset.sky = "none")),
  );

  return {
    hold(next) {
      // Stars are taken up to be joined: the comets on their way go out where they are.
      if (next && !held && dimTo === 0) quietComets(state.laps, state.time);
      held = next;
      wake();
    },
    dim(share) {
      stepped = Math.abs(share - dimTo) < JUMP;
      dimTo = share;
      // Without a canvas the drawing is dimmed all the same, at once.
      if (!live) shade(share);
      wake();
    },
    busy(next) {
      state.busy = next;
      wake();
    },
    vacate(next) {
      vacated = next;
      wake();
    },
    wave(small = false) {
      if (!this.waves()) return;
      settled();
      waved = performance.now();
      state.small = small;
      // By day the great wave breaks a flock out of the clouds.
      if (!small && state.day > 0 && !(held && !dimTo)) setOut(STRAY + strays++, BURST_LASTS, "burst");
      stirred();
    },
    // By day the processor's sky turns a still picture: no wave is seen on it, so none is sent
    // and nothing is waited for.
    waves: () => live && !still() && !(software && sunTo()),
    dispose() {
      gone = true;
      removeEventListener("pointermove", follow);
      removeEventListener("pointerdown", pressed, { capture: true });
      removeEventListener("pointerup", released, { capture: true });
      removeEventListener("pointercancel", released, { capture: true });
      removeEventListener("pointerout", out);
      for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const)
        removeEventListener(type, touched);
      removeEventListener("resize", resized);
      sizes?.disconnect();
      document.removeEventListener("visibilitychange", shown);
      calm.removeEventListener("change", moved);
      changed.disconnect();
      rest();
      canvas?.element.remove();
      canvas?.dispose();
      canvas = null;
      live = false;
      host.removeAttribute("data-live");
      host.removeAttribute("data-fields");
      host.removeAttribute("data-sun");
      tell?.(null);
    },
  };
}
