/**
 * What a click does by day (DESIGN.md, Effects: Whirl that runs): the whole whirl turns faster
 * for a few seconds, and where the click was the cloud is torn open. This keeps the runs and
 * the gaps; the canvas draws them, and reckons the run the same way for each place (day-shaders.ts).
 */
import { chance } from "./chance.ts";

/** A run is at its own pace again after this long, s. */
export const RUN_LASTS = 3.8;
/** The push reaches the whole whirl in this long, s. */
export const SPREADS = 0.5;
/** The most runs kept at once: their speeds together never pass three times that of one. */
export const RUNS = 6;
const FASTEST = 3;

/** At most so many gaps at once; a further one sends the oldest away, quickly but not at once,
    for which there is a place more. */
const AT_ONCE = 3;
export const GAPS = AT_ONCE + 1;
/** A gap sent away is gone this long after, ms. */
const HURRIED = 400;
/** How long a click's gap is along the stream, px; a tap's is shorter. */
const LONG = 240;
/** It opens in this long and closes over this long, s. */
const OPENS = 0.5;
const CLOSES = 2.2;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const at = clamp(t);
  return at * at * (3 - 2 * at);
};

/** The share of a run gone at share `s` of its time: it starts from rest without a jolt, is at
    its fastest a third of the way, and settles back. */
export function runWay(s: number) {
  const t = clamp(s);
  return t * t * t * (35 + t * (-105 + t * (126 + t * (-70 + t * 15))));
}

/** How fast it goes then, as a share of its fastest. */
export function runSpeed(s: number) {
  const t = clamp(s);
  return (105 * t * t * (1 - t) ** 4) / ((105 * 16) / 729);
}

type Run = { x: number; y: number; at: number; amount: number };
type Gap = { x: number; y: number; at: number; life: number; long: number; cut: number; ran: number };

export type Stream = {
  runs: Run[];
  gaps: Gap[];
  /** The runs that are over, each carried the whole whirl on for good. */
  done: number;
  /** How many gaps were ever torn: each has its own length of life. */
  torn: number;
};

export const aStream = (): Stream => ({
  runs: Array.from({ length: RUNS }, () => ({ x: 0, y: 0, at: -Infinity, amount: 0 })),
  gaps: Array.from({ length: GAPS }, () => ({ x: 0, y: 0, at: -Infinity, life: 4, long: LONG, cut: Infinity, ran: 0 })),
  done: 0,
  torn: 0,
});

const age = (run: Run, now: number) => (now - run.at) / 1000;
/** A run is over once the farthest place has come to rest too. */
const over = (run: Run, now: number) => run.amount === 0 || age(run, now) >= RUN_LASTS + SPREADS;

/** Takes what is over into what stays. */
function settle(stream: Stream, now: number) {
  for (const run of stream.runs) {
    if (run.amount === 0 || !over(run, now)) continue;
    stream.done += run.amount;
    run.amount = 0;
  }
}

/** How far the whirl has been carried on by runs, in whole runs, as its near places have it. */
export function ranBy(stream: Stream, now: number) {
  let ran = stream.done;
  for (const run of stream.runs) if (run.amount) ran += run.amount * runWay(age(run, now) / RUN_LASTS);
  return ran;
}

/** How much of one more run there is room for: no more than three times the speed of one. */
function room(stream: Stream, now: number) {
  let most = 1;
  for (let at = 0.1; at < RUN_LASTS; at += 0.1) {
    let going = 0;
    for (const run of stream.runs) if (run.amount) going += run.amount * runSpeed((age(run, now) + at) / RUN_LASTS);
    most = Math.min(most, (FASTEST - going) / runSpeed(at / RUN_LASTS));
  }
  return clamp(most);
}

/** Sets the whirl running from here, adding to what already runs; behind the open book by a
    share of a run. */
export function push(stream: Stream, x: number, y: number, now: number, share = 1) {
  settle(stream, now);
  const amount = Math.min(share, room(stream, now));
  const free = stream.runs.find((run) => run.amount === 0);
  if (!free || amount <= 0.01) return;
  free.x = x;
  free.y = y;
  free.at = now;
  free.amount = amount;
}

const runs = (gap: Gap, now: number) => now - gap.at < gap.life * 1000 && now - gap.cut < HURRIED;

/** Tears the cloud open here; `long` px along the stream. */
export function tear(stream: Stream, x: number, y: number, now: number, long = LONG) {
  const open = stream.gaps.filter((gap) => runs(gap, now) && gap.cut === Infinity);
  if (open.length >= AT_ONCE) open.reduce((a, b) => (b.at < a.at ? b : a)).cut = now;
  // A free place; else that of the one longest on its way out.
  const gap = stream.gaps.find((each) => !runs(each, now)) ?? stream.gaps.reduce((a, b) => (b.cut < a.cut ? b : a));
  gap.x = x;
  gap.y = y;
  gap.at = now;
  gap.long = long;
  gap.cut = Infinity;
  gap.ran = ranBy(stream, now);
  // Closed after 4 to 5 s.
  gap.life = 4 + chance(311 + stream.torn++)();
}

/** How far open a gap is at `age` s of its `life`, 0 to 1. */
export const gapShape = (age: number, life: number) => smooth(age / OPENS) * (1 - smooth((age - (life - CLOSES)) / CLOSES));

/** What one frame draws of it, written over for every frame. */
export type Flow = {
  /** For each run: where it set out from, seconds since (below 0: none), and its amount. */
  runs: Float32Array;
  /** The runs that are over, in whole runs. */
  done: number;
  /** For each gap: where it was torn, how far open, and how long along the stream, px. */
  gaps: Float32Array;
  /** For each gap: its age, s, and how far the runs have carried the whirl since. */
  rode: Float32Array;
};

export const aFlow = (): Flow => ({
  runs: new Float32Array(RUNS * 4).fill(0),
  done: 0,
  gaps: new Float32Array(GAPS * 4),
  rode: new Float32Array(GAPS * 2),
});

/** Writes the stream at `now` (ms) into `into`. True while any of it moves. */
export function readStream(stream: Stream, now: number, into: Flow) {
  settle(stream, now);
  let moving = false;
  into.done = stream.done;
  stream.runs.forEach((run, at) => {
    const on = run.amount > 0 && age(run, now) >= 0;
    into.runs[at * 4] = run.x;
    into.runs[at * 4 + 1] = run.y;
    into.runs[at * 4 + 2] = on ? age(run, now) : 0;
    into.runs[at * 4 + 3] = on ? run.amount : 0;
    moving ||= on;
  });
  const ran = ranBy(stream, now);
  stream.gaps.forEach((gap, at) => {
    const old = (now - gap.at) / 1000;
    const on = old >= 0 && runs(gap, now);
    into.gaps[at * 4] = gap.x;
    into.gaps[at * 4 + 1] = gap.y;
    into.gaps[at * 4 + 2] = on ? gapShape(old, gap.life) * (1 - smooth((now - gap.cut) / HURRIED)) : 0;
    into.gaps[at * 4 + 3] = gap.long;
    into.rode[at * 2] = on ? old : 0;
    into.rode[at * 2 + 1] = on ? ran - gap.ran : 0;
    moving ||= on;
  });
  return moving;
}
