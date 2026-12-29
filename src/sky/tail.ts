/**
 * How far behind its head a star's light reaches, and how bright it is along the way: its own
 * trail, and what it lays down while it runs a lap (DESIGN.md, Effects: Race of stars, Comets,
 * The sky surges). No part of it ever runs against the turning, because it never grows faster
 * than its head runs, so that its far end waits or moves on, and because light at a place the
 * head has passed only sinks. All of it is a function of the moment. The shaders reckon the
 * same (shaders.ts, TAIL).
 */
import { COMET, DIMS_IN, gatherOf, type Lap } from "./laps.ts";
import { lapShare, lapSpeed, lapWay, surgeOf } from "./motion.ts";
import { smooth } from "./sun.ts";
import type { Trail } from "./trails";

/** The last of a comet's lap, in which its light sinks from the far end to the head, s. */
export const SINKS = 2;
/** How much of the tail the edge of the sinking light is spread over, so that it dims and is
    never cut. */
export const SOFT = 0.7;
/** How much of its own trail a gathering comet draws in. */
export const DRAWS = 0.8;
/** How softly a length comes to its most: from this much short of it to this much past. */
export const KNEE = 0.35;
/** The light of a lap comes up in this long as it sets out, s: evenly, so that no place of a
    given brightness falls back while the lap is still short. */
export const COMES_UP = 0.15;

const TAU = 2 * Math.PI;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, by: number) => a + (b - a) * by;

/** `x`, and `most` from there on, with no corner between: it never grows faster than `x`. */
export function capped(x: number, most: number) {
  if (most <= 0) return 0;
  if (x <= most * (1 - KNEE)) return x;
  if (x >= most * (1 + KNEE)) return most;
  const short = most * (1 + KNEE) - x;
  return most - (short * short) / (4 * most * KNEE);
}

/** What a star's light reaches and does at one moment. Lengths are radians round the pole,
    measured back from the head. */
export type Tail = {
  /** How far its own trail reaches. */
  own: number;
  /** How far its own trail is lit up, 0 to 1: a comet gathering. */
  boost: number;
  /** How far the light of its lap is unrolled. */
  lap: number;
  /** How much of that, from the head, still has light: past 1 all of it, 0 none. */
  front: number;
  /** How bright the light of its lap is: coming up as it sets out, and gone where it was put
      out. */
  kept: number;
  /** 1 for a comet, 0 for a runner of a race. */
  comet: number;
};

type Flies = Pick<Trail, "sweep" | "pace" | "seed">;

/** How much of the sinking of a comet's light is gone at `time`, 0 to 1. */
const sunk = (lap: Lap, time: number) => clamp((time - lap.start - lap.length + SINKS) / SINKS);

/** The light of `trail` at `time`, with the lap it runs, if any. `trailing` is how far the surge
    of the sky has lately carried it, in surges (sky.ts): as far as that its trail is drawn out,
    at most to twice its length. */
export function tailAt(lap: Lap | null, trail: Flies, time: number, trailing = 0): Tail {
  const own = trail.sweep + capped(surgeOf(trail.seed) * trailing, trail.sweep);
  if (!lap || time >= lap.start + lap.length) return { own, boost: 0, lap: 0, front: 0, kept: 0, comet: 0 };

  const since = time - lap.start;
  const run = lapShare(lap, time);
  const kept = 1 - smooth(0, DIMS_IN, time - lap.until);
  const up = clamp(since / COMES_UP);
  /** How far its head has run since it set out. */
  const gone = since > 0 ? trail.pace * since + TAU * lapWay(run) : 0;

  if (lap.kind !== COMET) {
    // Up to three times its own at its fastest, and never too short to be seen.
    const most = Math.min(Math.max(3 * own, 1.3), 4.2);
    const unrolled = capped(gone, most) * lapSpeed(Math.max(run, 1 / 3));
    return { own, boost: 0, lap: unrolled, front: 1 + SOFT, kept: kept * up * (1 - smooth(0.7, 1, run)), comet: 0 };
  }

  // It gathers: its trail draws in and lights up. Put out while it gathers, it draws in no
  // further, so that nothing grows back before its head runs.
  const gathering = gatherOf(trail.seed);
  const drawn = DRAWS * clamp(1 + Math.min(since, lap.until - lap.start) / gathering) ** 2;
  const lit = since < 0 ? clamp(1 + since / gathering) ** 2 : 1 - smooth(0, 1.1, since);
  const s = sunk(lap, time);
  return {
    // What is left of it waits where the star set out, until the head has run that far again.
    own: own * (1 - drawn) + capped(gone, own * drawn),
    boost: 0.75 * lit * kept,
    lap: capped(gone, lap.tail),
    front: (1 + SOFT) * (1 - s * s * (3 - 2 * s)),
    kept: kept * up,
    comet: 1,
  };
}

/** How far back anything of it is lit. */
export const reachOf = ({ own, lap, front }: Tail) => Math.max(own, lap * Math.min(1, Math.max(0, front)));

/** The floor of light that holds a lit trail along its whole way, soft at its far end. */
const floor = (u: number) => 0.45 * (1 - 0.6 * u) * (1 - smooth(0.85, 1, u));

/** How bright the light is `d` radians behind the head, 0 to 1: of its own trail or of its lap,
    whichever is the brighter there. `strength` is the star's, and `lift` what a phone adds. */
export function lightAt(tail: Tail, d: number, strength: number, lift: number) {
  let own = 0;
  if (d < tail.own) {
    const u = d / tail.own;
    const peak = mix(Math.min(1, (0.05 + 0.8 * mix(strength, 1, tail.boost)) * lift), 1, tail.boost);
    const fade = (1 - u) ** mix(1.35, 1, tail.boost);
    own = peak * mix(fade, Math.max(fade, floor(u)), 0.5 * tail.boost);
  }
  let lap = 0;
  if (d < tail.lap) {
    const u = d / tail.lap;
    // The floor comes in as the tail is laid: on a very short one it would fall back a little.
    const fade = mix(1 - u, Math.max(1 - u, floor(u)), 0.5 * smooth(0, 0.6, tail.lap)) * (1 - smooth(0.85, 1, u));
    const sinking = 1 - smooth(tail.front - SOFT, tail.front, u);
    lap = fade * sinking * tail.kept;
  }
  return Math.max(own, lap);
}

/** What the star at the head does at `time`, each 0 to 1: how far it burns as one that runs, as
    a comet, how it swells and trembles as it gathers, and the flash as it flares. */
export function headAt(lap: Lap, seed: number, time: number) {
  if (time >= lap.start + lap.length) return { lapping: 0, comet: 0, swell: 0, tremble: 0, flare: 0 };
  const since = time - lap.start;
  const run = lapShare(lap, time);
  const kept = 1 - smooth(0, DIMS_IN, time - lap.until);
  const running = mix(0.75, 1, smooth(0, 0.08, run)) * kept;
  if (lap.kind !== COMET)
    return { lapping: smooth(0, 0.1, since) * running * (1 - smooth(0.7, 1, run)), comet: 0, swell: 0, tremble: 0, flare: 0 };
  const gathered = clamp(1 + since / gatherOf(seed)) ** 2;
  const swell = (since < 0 ? gathered : 1 - smooth(0, 1.1, since)) * kept;
  // Its head is the last of it to go.
  const lapping = since < 0 ? 0.75 * swell : running * (1 - smooth(0.45, 1, sunk(lap, time)));
  return {
    lapping,
    comet: lapping * smooth(0, 0.15, run),
    swell,
    tremble: swell * (1 - smooth(0, 0.15, since)),
    flare: smooth(0, 0.1, since) * (1 - smooth(0.1, 0.8, since)) * kept,
  };
}

/** A spark a comet sheds at `born`, by two rolls of chance: how far behind the head it is left,
    radians, and how strong it is. They are shed where there is light: at the head, and as the
    light sinks along what is still lit, ever fainter. */
export function sparkAt(lap: Lap, trail: Flies, born: number, where: number, far: number) {
  if (born <= lap.start || born >= lap.start + lap.length) return { back: 0, strength: 0 };
  const tail = tailAt(lap, trail, born);
  const s = sunk(lap, born);
  return {
    back: s > 0 && where < 0.75 ? far * 0.9 * tail.lap * Math.min(1, tail.front) : 0,
    strength: (1 - s * s * (3 - 2 * s)) * tail.kept,
  };
}
