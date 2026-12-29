/**
 * The day's sky on the living sky's canvas (DESIGN.md, Effects; docs/ARCHITECTURE.md, The sky
 * by day): from the same `Frame` as the night's (canvas.ts), the whirl of painted clouds, the
 * sun in its eye, the gaps a click tears, and what comes by itself: rays from behind a cloud,
 * and birds. The clouds are pictures that are only turned, so nothing is made here: one pass
 * over a buffer of its own, which is laid on the canvas in every frame, and the birds and the
 * motes over it. Where the machine has no graphics chip, none of the whirl is drawn: a still
 * picture of it turns behind the canvas (sky.css), and only birds and torn places are drawn
 * here.
 */
import { BIRDS, MOTES, SPREAD, TORN, WHIRL } from "./day-shaders";
import { DAY_FIELDS } from "./fields";
import { FIELDS, fieldsBuffer } from "./fields-pass";
import { aPath, BIRD, layPath, MOST_BIRDS, placeBirds, type View } from "./flock";
import { WAKE } from "./hand";
import { aSpot, spotOf, type Stands } from "./heaps";
import { groupOf, RAYS_LAST, raysLevel } from "./moments";
import { loadPictures } from "./pictures";
import { programs, type Program } from "./programs";
import { DAY, sharpOf } from "./quality";
import { aBurst, MOST_RAYS, MOTE, MOTES as MOTES_LIT, pickBurst, placeMotes, shineRays } from "./rays";
import { GAPS, RUN_LASTS, RUNS, runWay, SPREADS } from "./run";
import type { Frame, Group } from "./sky";
import { drawBirds } from "./sprites";
import { frontShare, own, RING_LASTS, RING_STRENGTH, smooth as between, WAVE_CROSSES } from "./sun";
import { BANKS_PERIOD, BOOK, DETAIL_ROUND, DRIFT, eyeOf, periodOf, RINGS, runAt, turnAt } from "./whirl";

/** The clouds, and with them the birds, come up over this long, ms: nothing of the day is
    there all at once. */
const FORMS = 700;
const TAU = 2 * Math.PI;
/** The two ranks of far cloud, the nearer first: one turn, s; how far round the whirl and how
    far out, in periods, the picture begins; how fast it is drawn in, of the clouds' own draw;
    and how thick at its thickest, least and most. */
const SAILS = [
  { turn: 400, round: 0, out: 0, drawn: 0.6, least: 0.4, most: 0.55 },
  { turn: 470, round: 0.27, out: 0.5, drawn: 0.4, least: 0.35, most: 0.46 },
];
/** They swell and thin once in so long, s; and how far a surge carries them on, turns: less
    than any cloud before them. */
const SWELL = 44;
const LEAPS = 0.022;
/** No ray reaches farther from its cloud than this much of the window's height. */
const RAY_REACH = 0.6;
/** How much of the closed book's half size hides the sky for certain, as it tilts and rises. */
const BEHIND_BOOK = 0.8;

const frac = (x: number) => x - Math.floor(x);

/** What the sky of a graphics chip draws with, and what that of a processor does. */
const SOURCES = { whirl: WHIRL, spread: SPREAD, birds: BIRDS, motes: MOTES, fields: FIELDS };
const SOFTWARE = { torn: TORN, birds: BIRDS, fields: FIELDS };
type Name = "whirl" | "spread" | "torn" | "birds" | "motes" | "fields";

export type Place = {
  /** The pole, and px for one chart unit, CSS px. */
  view: View;
  /** Canvas px to a CSS px. */
  ratio: number;
  /** The canvas, px. */
  across: number;
  down: number;
  level: number;
};

export type Day = {
  /** The window, the step of quality, or the colours changed. */
  layout(place: Place): void;
  /** Whether something of it is still coming up. */
  fading(): boolean;
  /** Draws the whirl over what is on the canvas. */
  sky(frame: Frame): void;
  /** Draws the birds, and where there is no whirl of the card's own, the torn places. */
  life(frame: Frame): void;
  dispose(): void;
};

type Read = (name: string, into: Float32Array, at: number) => void;

/** The colours of the styles the day is drawn in (sky.css). */
const TONES = [
  "sunlight", "day-pale", "day-blue", "day-deep", "day-cobalt",
  "cloud", "cloud-mid", "cloud-shade", "cloud-deep", "gilt", "gold", "haze-day", "bird",
  "day-field-light", "day-field-dark", "day-field-warm",
] as const;
type Tone = (typeof TONES)[number];
/** Which of them each uniform of the sky's colours takes. */
const UNIFORMS = {
  u_sunlight: "sunlight", u_pale: "day-pale", u_blue: "day-blue", u_deep: "day-deep", u_cobalt: "day-cobalt",
  u_cloud: "cloud", u_body: "cloud-mid", u_shade: "cloud-shade", u_core: "cloud-deep",
  u_gilt: "gilt", u_haze: "haze-day",
} as const satisfies Record<string, Tone>;

/** The texture unit of the grain of chance, which the canvas keeps for both skies. */
const GRAIN_UNIT = 1;

/** Those of them a torn place over the still picture takes. */
const TORN_TONES = ["u_sunlight", "u_cloud"] as const;
/** And those the day's ground and its haze are made of. */
const GROUND_TONES = ["u_sunlight", "u_pale", "u_blue", "u_deep", "u_cobalt", "u_body"] as const;

/**
 * `small` takes the pictures at half size, as a phone does. `level` is the lowest step the sky
 * may stand at: a machine with no graphics chip starts at the last and never leaves it. Null
 * where the programs or the pictures cannot be had: the still picture stands then.
 */
export async function makeDay(gl: WebGL2RenderingContext, read: Read, small: boolean, level = 0): Promise<Day | null> {
  const whole = DAY[level].sharp > 0;
  const made = await programs<Name>(gl, (whole ? SOURCES : SOFTWARE) as Record<Name, typeof WHIRL>);
  if (!made) return null;
  const names = whole ? ["near", "mid", "far", "banks", "detail"] : ["detail"];
  const pictures = await loadPictures(names, small && whole);
  if (!pictures) return null;

  // ——— Pictures ———

  const textures: WebGLTexture[] = [];
  const texture = (unit: number, wrap: number, min: number) => {
    const one = gl.createTexture();
    textures.push(one);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, one);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return one;
  };

  // Units 2 to 8: 0 and 1 are the night's. The detail is the last of the pictures.
  const UNIT = { near: 2, mid: 3, distant: 4, fine: 5, soft: 6, birds: 7, banks: 8, ground: 9 };
  const units = whole ? [UNIT.near, UNIT.mid, UNIT.distant, UNIT.banks, UNIT.fine] : [UNIT.fine];
  const painted = pictures.map((picture, at) => {
    const one = texture(units[at], gl.REPEAT, gl.LINEAR_MIPMAP_NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    picture.close?.();
    return one;
  });
  const birdSheet = texture(UNIT.birds, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);

  /** The day's ground and its fields of blue, on a buffer of their own (fields-pass.ts). */
  const ground = fieldsBuffer(gl, UNIT.ground, GRAIN_UNIT);

  /** The buffer the whirl is drawn on. */
  const soft = { texture: texture(UNIT.soft, gl.CLAMP_TO_EDGE, gl.LINEAR), frame: gl.createFramebuffer(), width: 0, height: 0 };
  gl.bindFramebuffer(gl.FRAMEBUFFER, soft.frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, soft.texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);

  // ——— The birds, placed anew for each frame into the same arrays ———

  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const nothing = gl.createVertexArray();
  arrays.push(nothing);
  const instanced = (floats: number) => {
    const data = new Float32Array(floats);
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    const array = gl.createVertexArray();
    arrays.push(array);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let at = 0; at < 2; at++) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, BIRD * 4, at * 16);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
    return { data, buffer, array };
  };
  const birds = instanced(MOST_BIRDS * BIRD);
  // Two bursts of rays may stand, each with its own.
  const motes = instanced(2 * MOTES_LIT.many * MOTE);

  // ——— What comes by itself: found or laid once, then only followed ———

  /** The way of each group of birds in the air. */
  const paths = [aPath(), aPath()] as const;
  /** The rays of both bursts, as the whirl is told of them. */
  const rayed = new Float32Array(2 * MOST_RAYS * 4);
  /** The bursts of rays, two at most: which of the list each is, whether a cloud was found for
      it, that cloud's place, the way its fan's middle points, turns, and how strongly it is
      there. */
  const bursts = [0, 1].map((at) => ({
    burst: aBurst(),
    of: -1,
    found: false,
    spot: aSpot(),
    lit: { x: 0, y: 0, middle: 0, level: 0 },
    shining: rayed.subarray(at * MOST_RAYS * 4, (at + 1) * MOST_RAYS * 4),
  }));
  /** Where the last burst's cloud stood: the next is another. */
  const last = { x: -1e4, y: -1e4 };
  const burstAt = new Float32Array(8);
  const heapAt = new Float32Array(8);
  /** How each ring stands, its turns and periods counted on without end. */
  const stands: Stands[] = RINGS.map(() => ({ turn: 0, drawn: 0, asideX: 0, asideY: 0, carried: 0 }));

  // ——— The place and the colours ———

  let place: Place | null = null;
  let eye = 0;
  let far = 0;
  let stale = true;
  let was = false;
  let tick = 0;
  /** When the whirl and the birds were first drawn. */
  let shown = 0;
  let born = 0;
  /** How far behind the open book the buffer was last drawn. */
  let dimmed = 0;

  const tones = new Float32Array(TONES.length * 4);
  const tone = (at: WebGLUniformLocation | null, name: Tone) => {
    const from = TONES.indexOf(name) * 4;
    gl.uniform3f(at, tones[from], tones[from + 1], tones[from + 2]);
  };

  const colours = () => {
    TONES.forEach((name, at) => read(`--sky-${name}`, tones, at * 4));
    gl.activeTexture(gl.TEXTURE0 + UNIT.birds);
    gl.bindTexture(gl.TEXTURE_2D, birdSheet);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawBirds());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  };

  const layout = (next: Place) => {
    place = next;
    colours();
    const { view, level } = next;
    eye = eyeOf(view.scale, view.width, view.height);
    far = Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y));
    if (DAY[level].sharp) {
      const sharp = sharpOf(level, next.ratio);
      const width = Math.max(1, Math.round(view.width * sharp));
      const height = Math.max(1, Math.round(view.height * sharp));
      if (width !== soft.width || height !== soft.height) {
        soft.width = width;
        soft.height = height;
        gl.activeTexture(gl.TEXTURE0 + UNIT.soft);
        gl.bindTexture(gl.TEXTURE_2D, soft.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.activeTexture(gl.TEXTURE0);
      }
    }
    stale = true;
  };

  // ——— What moves in a frame, written over for each ———

  const rings = new Float32Array(RINGS.length * 4);
  const bands = new Float32Array(RINGS.flatMap((ring) => ring.band));
  const kinds = new Float32Array(RINGS.flatMap((ring) => [periodOf(ring.sheet), ring.pale, ring.run / 360, 0]));
  const stirred = new Float32Array(WAKE * 4);
  /** Each rank of far cloud: turns gone round, periods drawn in, and how thick. */
  const sails = new Float32Array(SAILS.length * 4);
  const gaps = new Float32Array(GAPS * 4);
  const hole = new Float32Array(4);
  /** Whether a gap is open, a run goes, and the hand is on the sky. */
  let open = false;
  let running = false;
  let awake = false;

  /** Each gap where the stream has carried it, and how far open it is. */
  const ride = (frame: Frame) => {
    const { view } = place!;
    const { flow } = frame;
    open = false;
    for (let i = 0; i < GAPS; i++) {
      const at = i * 4;
      const shape = flow.gaps[at + 2];
      if (shape <= 0) {
        gaps.fill(0, at, at + 4);
        continue;
      }
      open = true;
      let x = flow.gaps[at];
      let y = flow.gaps[at + 1];
      if (!frame.calm) {
        // Clockwise with the whirl, at its pace there, and drawn in with it.
        const dx = x - view.x;
        const dy = y - view.y;
        const v = Math.log(Math.max(1, Math.hypot(dx, dy)) / eye);
        const turn = TAU * (flow.rode[i * 2] / turnAt(v) + (flow.rode[i * 2 + 1] * runAt(v)) / 360);
        const nearer = Math.exp(-DRIFT * flow.rode[i * 2]);
        x = view.x + (dx * Math.cos(turn) - dy * Math.sin(turn)) * nearer;
        y = view.y + (dx * Math.sin(turn) + dy * Math.cos(turn)) * nearer;
      }
      gaps[at] = x;
      gaps[at + 1] = y;
      gaps[at + 2] = shape * (1 - 0.5 * frame.dim);
      gaps[at + 3] = flow.gaps[at + 3];
    }
  };

  /** Where each ring stands in this frame: what the whirl is told, and what its clouds are
      found by. */
  const stand = (frame: Frame) => {
    // No depth parts from another behind the open book.
    const aside = 1 - frame.dim;
    for (let at = 0; at < RINGS.length; at++) {
      const ring = RINGS[at];
      const one = stands[at];
      one.turn = frame.mist / ring.turn + (ring.leap * frame.surged) / TAU + ring.at[0];
      one.drawn = (DRIFT * frame.mist) / periodOf(ring.sheet) + ring.at[1];
      one.asideX = -frame.x * ring.shift * aside || 0;
      one.asideY = -frame.y * ring.shift * aside || 0;
      one.carried = (frame.flow.done * ring.run) / 360;
    }
  };

  /** How far the runs have carried the whirl at `x`, `y`, degrees' worth of turns, as the
      shader reckons it: a run reaches farther places later. */
  const carriedAt = (frame: Frame, x: number, y: number) => {
    let carried = frame.flow.done;
    const { runs } = frame.flow;
    for (let i = 0; i < RUNS; i++) {
      if (runs[i * 4 + 3] <= 0) continue;
      const since = runs[i * 4 + 2] - (Math.hypot(x - runs[i * 4], y - runs[i * 4 + 1]) / (far * 2)) * SPREADS;
      carried += runs[i * 4 + 3] * runWay(Math.min(1, Math.max(0, since / RUN_LASTS)));
    }
    return carried;
  };

  /** A burst's cloud: found when it first comes, on the other side of the book from one that
      still stands, then followed. */
  const shine = (frame: Frame, at: 0 | 1) => {
    const its = bursts[at];
    const { burst, spot, lit } = its;
    const rays = frame.rays[at];
    lit.level = 0;
    if (rays.age < 0) return;
    const { view } = place!;
    if (its.of !== rays.k) {
      its.of = rays.k;
      const other = bursts[1 - at];
      const others = frame.rays[1 - at];
      const beside = others.age >= 0 && other.of === others.k && other.found && others.age < other.burst.wait + RAYS_LAST;
      // And where that one has yet to show, not before it does.
      const from = beside && others.age < other.burst.wait ? other.burst.wait : 0;
      its.found = pickBurst(burst, rays.k, stands, view, eye, frame.clear, small, last, beside ? other.lit : null, from);
      // The sky holds the burst's place no longer than it stands.
      rays.wait = its.found ? burst.wait : -RAYS_LAST;
    }
    if (!its.found) return;
    const age = rays.age - burst.wait;
    const ring = RINGS[burst.ring];
    const one = stands[burst.ring];
    const out = eye * (1 + 0.36 * widening(frame));
    spotOf(spot, ring.sheet, burst.heap, burst.n, one, view.x, view.y, out);
    // A run carries it on.
    one.carried = (carriedAt(frame, spot.x, spot.y) * ring.run) / 360;
    spotOf(spot, ring.sheet, burst.heap, burst.n, one, view.x, view.y, out);
    one.carried = (frame.flow.done * ring.run) / 360;
    lit.x = spot.x;
    lit.y = spot.y;
    lit.level = raysLevel(age) * rays.strength * frame.woken;
    if (lit.level <= 0) return;
    last.x = spot.x;
    last.y = spot.y;
    lit.middle = Math.atan2(spot.y - view.y, spot.x - view.x) / TAU + burst.tilt;
    shineRays(its.shining, burst, age, view.height);
  };

  const reckon = (frame: Frame) => {
    ride(frame);
    shine(frame, 0);
    shine(frame, 1);
    running = false;
    for (let i = 0; i < RUNS; i++) if (frame.flow.runs[i * 4 + 3] > 0) running = true;
    awake = false;
    for (let at = 0; at < WAKE; at++) {
      for (let part = 0; part < 4; part++) stirred[at * 4 + part] = frame.hand.dust[at * 4 + part];
      if (frame.hand.glow[at] > 0 || stirred[at * 4 + 2] || stirred[at * 4 + 3]) awake = true;
    }
  };

  /** How far the wave of gold has come from the pole, CSS px; below 0, none. */
  const front = (frame: Frame) => {
    if (frame.wave < 0) return -1;
    const from = BOOK.half * place!.view.scale * 0.6;
    return from + frontShare(frame.wave / (frame.small ? RING_LASTS : WAVE_CROSSES)) * (far + 220 - from);
  };

  /** How strong the wave is, and how much of the gold it laid on the edges it passed stays. */
  const gilding = (frame: Frame) => {
    if (frame.wave < 0) return [0, 0] as const;
    const strength = frame.small ? RING_STRENGTH : 1;
    const gone = frame.small ? between(0.3, RING_LASTS, frame.wave) : between(WAVE_CROSSES, 2.8, frame.wave);
    return [strength, strength * (1 - gone)] as const;
  };

  /** The great wave drives the clouds outward, so that the eye stands wide for a moment; the
      opening then draws them back in. 0 to 1. */
  const widening = (frame: Frame) =>
    frame.wave < 0 || frame.small ? 0 : between(0, 0.8, frame.wave) * (1 - between(1.2, 2.8, frame.wave));

  // Where the ground lies and when, written over for each drawing of it.
  const groundAt = { poleX: 0, poleY: 0, width: 0, height: 0 };
  const groundFrame = { time: 0, dim: 0, front: 0, strength: 0 };
  const paints = {
    light: tones.subarray(TONES.indexOf("day-field-light") * 4),
    dark: tones.subarray(TONES.indexOf("day-field-dark") * 4),
    warm: tones.subarray(TONES.indexOf("day-field-warm") * 4),
  };
  const made_ = () => {
    for (const uniform of GROUND_TONES) tone(made.fields.at[uniform], UNIFORMS[uniform]);
    gl.uniform1f(made.fields.at.u_scale, place!.view.scale);
  };
  const lay = (frame: Frame) => {
    const { view } = place!;
    groundAt.poleX = view.x;
    groundAt.poleY = view.y;
    groundAt.width = view.width;
    groundAt.height = view.height;
    groundFrame.time = frame.drift;
    groundFrame.dim = frame.dim;
    groundFrame.front = Math.max(0, front(frame));
    groundFrame.strength = frame.wave < 0 ? 0 : frame.small ? RING_STRENGTH : 1;
    ground.draw(made.fields, groundAt, groundFrame, DAY_FIELDS, paints, made_);
  };

  const paint = (frame: Frame) => {
    const { view } = place!;
    lay(frame);
    const of = made.whirl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft.frame);
    gl.viewport(0, 0, soft.width, soft.height);
    gl.disable(gl.BLEND);
    gl.useProgram(of.program);
    // The pictures stay bound to their units.
    gl.uniform1i(of.at.u_near, UNIT.near);
    gl.uniform1i(of.at.u_mid, UNIT.mid);
    gl.uniform1i(of.at.u_distant, UNIT.distant);
    gl.uniform1i(of.at.u_fine, UNIT.fine);
    gl.uniform1i(of.at.u_banks, UNIT.banks);
    gl.uniform1i(of.at.u_ground, UNIT.ground);
    gl.uniform4f(of.at.u_over, view.x, view.y, view.width, view.height);
    // Thinner behind the open book.
    const thin = 1 - 0.45 * frame.dim;
    for (let at = 0; at < SAILS.length; at++) {
      const { turn, round, out, drawn, least, most } = SAILS[at];
      sails[at * 4] = frac(frame.mist / turn + LEAPS * frame.surged + round);
      sails[at * 4 + 1] = frac((DRIFT * drawn * frame.mist) / BANKS_PERIOD + out);
      sails[at * 4 + 2] = least * thin;
      sails[at * 4 + 3] = most * thin;
    }
    gl.uniform4fv(of.at.u_sail, sails);
    gl.uniform1f(of.at.u_swell, frac(frame.mist / SWELL));
    gl.uniform4fv(of.at.u_hush, frame.hush);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform2f(of.at.u_buf, soft.width, soft.height);
    gl.uniform1f(of.at.u_zoom, soft.width / view.width);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_scale, view.scale);
    gl.uniform1f(of.at.u_eye, eye * (1 + 0.36 * widening(frame)));
    gl.uniform1f(of.at.u_far, far);

    for (let at = 0; at < RINGS.length; at++) {
      rings[at * 4] = frac(stands[at].turn);
      rings[at * 4 + 1] = frac(stands[at].drawn);
      rings[at * 4 + 2] = stands[at].asideX;
      rings[at * 4 + 3] = stands[at].asideY;
    }
    gl.uniform4fv(of.at.u_ring, rings);
    gl.uniform4fv(of.at.u_band, bands);
    gl.uniform4fv(of.at.u_kind, kinds);
    gl.uniform3f(
      of.at.u_boil,
      frac(frame.mist * 0.006),
      frac(frame.mist * 0.0035),
      frac((DRIFT * frame.mist * DETAIL_ROUND) / TAU),
    );
    gl.uniform1f(of.at.u_woken, frame.woken);
    gl.uniform1f(of.at.u_sun, frame.day);
    gl.uniform1f(of.at.u_dim, frame.dim);
    gl.uniform1f(of.at.u_stretch, frame.stretch);
    gl.uniform1f(of.at.u_breath, 0.5 + 0.5 * Math.cos((TAU * frame.time) / 12));
    gl.uniform1f(of.at.u_front, front(frame));
    gl.uniform2f(of.at.u_waved, ...gilding(frame));

    // Behind the closed book, well inside its edges, only the plain blue (day-shaders.ts).
    const wide = frame.covered ? BOOK.half * view.scale * BEHIND_BOOK : 0;
    const tall = frame.covered ? BOOK.tall * view.scale * BEHIND_BOOK : 0;
    if (frame.covered) gl.uniform4f(of.at.u_behind, view.x - wide, view.y - tall, view.x + wide, view.y + tall);
    else gl.uniform4f(of.at.u_behind, 0, 0, 0, 0);
    for (let at = 0; at < 2; at++) {
      const { burst, spot, lit } = bursts[at];
      burstAt[at * 4] = lit.x;
      burstAt[at * 4 + 1] = lit.y;
      burstAt[at * 4 + 2] = frac(lit.middle);
      burstAt[at * 4 + 3] = lit.level;
      heapAt[at * 4] = spot.wide;
      heapAt[at * 4 + 1] = spot.tall;
      heapAt[at * 4 + 2] = burst.ring;
      heapAt[at * 4 + 3] = view.height * RAY_REACH;
    }
    gl.uniform4fv(of.at.u_burst, burstAt);
    gl.uniform4fv(of.at.u_heap, heapAt);
    gl.uniform4fv(of.at.u_rays, rayed);
    // Over a phone's narrow band of cloud the rays show a little through the clouds before them.
    gl.uniform1f(of.at.u_veil, small ? 0.25 : 1);
    gl.uniform4fv(of.at.u_run, frame.flow.runs);
    gl.uniform1f(of.at.u_done, frame.flow.done);
    gl.uniform1f(of.at.u_running, running ? 1 : 0);
    gl.uniform4fv(of.at.u_gap, gaps);
    // A sky that is to be calm neither twists nor tears: its cloud thins there and brightens.
    gl.uniform1f(of.at.u_calm, frame.calm ? 1 : 0);
    gl.uniform4fv(of.at.u_stir, stirred);
    gl.uniform1fv(of.at.u_glow, frame.hand.glow);
    gl.uniform1f(of.at.u_reach, frame.hand.reach);
    gl.uniform1f(of.at.u_awake, awake ? 1 : 0);
    for (const [uniform, name] of Object.entries(UNIFORMS)) tone(of.at[uniform], name);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** The buffer laid over the canvas, `level` strong. */
  const over = (frame: Frame, level: number) => {
    const { view, ratio } = place!;
    gl.viewport(0, 0, place!.across, place!.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const of = made.spread;
    gl.useProgram(of.program);
    gl.uniform1i(of.at.u_soft, UNIT.soft);
    gl.uniform1f(of.at.u_level, level);
    gl.uniform2f(of.at.u_res, place!.across, place!.down);
    gl.uniform1f(of.at.u_sun, frame.day);
    gl.uniform1f(of.at.u_far, far);
    gl.uniform3f(of.at.u_place, view.x * ratio, view.y * ratio, ratio);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const sky = (frame: Frame) => {
    if (!place || !place.view.scale) return;
    const { sharp, every } = DAY[place.level];
    if (!sharp) return;
    stand(frame);
    const now = performance.now();
    shown ||= now;
    // Where the sky wakes, its clouds rise from the eye; where it stands awake already, as
    // after a change of theme, they come up.
    const level = frame.woken < 1 ? 1 : Math.min(1, (now - shown) / FORMS);
    reckon(frame);
    // Drawn anew every so many frames; in each while anything but the slow turning happens, as
    // the book's movement does: a picture that was held would jump at its end. The slow turning
    // alone waits while the book moves.
    const urgent =
      running || open || awake || frame.wave >= 0 || (frame.day > 0 && frame.day < 1) || frame.woken < 1 || frame.stretch > 0 ||
      frame.dim !== dimmed;
    // What the book covered is painted again the moment it gives way.
    const uncovered = frame.covered !== was;
    was = frame.covered;
    if (stale || urgent || uncovered || (!frame.busy && tick++ % every === 0)) {
      paint(frame);
      stale = false;
      dimmed = frame.dim;
    }
    over(frame, level);
  };

  const fill = (of: ReturnType<typeof instanced>, count: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, of.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, of.data, 0, count * BIRD);
  };

  /** How many a group is: of the list, a few behind the open book, or the wave's flock. */
  const sizeOf = ({ k, kind, lasts }: Group) => {
    if (kind === "list") return groupOf(k, small);
    const flock = kind === "burst";
    const count = flock ? (small ? 8 + Math.floor(own(k) * 5) : 12 + Math.floor(own(k) * 9)) : 1 + Math.floor(own(k) * 3);
    return { count, flock, lasts };
  };

  /** The groups in the air, each on its way, as strongly as `level` lets them. */
  const fly = (frame: Frame, level: number) => {
    const { view } = place!;
    let count = 0;
    for (let at = 0; at < 2; at++) {
      const group = frame.birds[at];
      if (group.age < 0) continue;
      const path = paths[at];
      if (path.k !== group.k)
        layPath(path, group.k, sizeOf(group), stands, view, eye, frame.keeps, small, group.kind === "burst");
      count += placeBirds(birds.data, count, path, group.age, group.strength, view, eye, frame.keeps, frame.hand);
    }
    if (!count || level <= 0) return;
    fill(birds, count);
    const of = made.birds;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    // Behind the open book they come by at half light, hazier.
    gl.uniform1f(of.at.u_level, level * (1 - 0.5 * frame.dim));
    gl.uniform1i(of.at.u_sheet, UNIT.birds);
    // The clouds the whirl has drawn hide them where they come out and go in.
    gl.uniform1i(of.at.u_soft, UNIT.soft);
    gl.uniform1f(of.at.u_hides, DAY[place!.level].sharp ? 1 : 0);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_far, Math.hypot(view.width, view.height) / 2);
    tone(of.at.u_warm, "sunlight");
    const bird = TONES.indexOf("bird") * 4;
    gl.uniform4f(of.at.u_tone, tones[bird], tones[bird + 1], tones[bird + 2], tones[bird + 3]);
    gl.bindVertexArray(birds.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  /** Where no whirl is drawn here, the torn places over the still picture. */
  const tear = (frame: Frame) => {
    const { view } = place!;
    ride(frame);
    if (!open) return;
    lay(frame);
    gl.viewport(0, 0, place!.across, place!.down);
    gl.enable(gl.BLEND);
    const of = made.torn;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_scale, view.scale);
    gl.uniform1i(of.at.u_ground, UNIT.ground);
    gl.uniform4f(of.at.u_over, view.x, view.y, view.width, view.height);
    gl.uniform1i(of.at.u_fine, UNIT.fine);
    gl.uniform1f(of.at.u_faint, frame.day);
    for (const uniform of TORN_TONES) tone(of.at[uniform], UNIFORMS[uniform]);
    gl.bindVertexArray(nothing);
    for (let i = 0; i < GAPS; i++) {
      if (gaps[i * 4 + 2] <= 0) continue;
      for (let part = 0; part < 4; part++) hole[part] = gaps[i * 4 + part];
      gl.uniform4fv(of.at.u_hole, hole);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  /** The motes in the rays. */
  const light = (frame: Frame, level: number) => {
    if (level <= 0) return;
    let count = 0;
    for (let at = 0; at < 2; at++) {
      const { burst, shining, spot, lit } = bursts[at];
      if (lit.level <= 0) continue;
      count += placeMotes(motes.data, burst, shining, spot, lit.middle, frame.rays[at].age - burst.wait, lit.level, frame.keeps, small, count);
    }
    if (!count) return;
    const { view } = place!;
    fill(motes, count);
    const of = made.motes;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform1f(of.at.u_level, level);
    tone(of.at.u_light, "cloud");
    tone(of.at.u_warm, "sunlight");
    gl.bindVertexArray(motes.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  const life = (frame: Frame) => {
    if (!place || !place.view.scale) return;
    const now = performance.now();
    born ||= now;
    // They come as the light does, out of the haze where the sky stands awake already.
    const up = frame.woken < 1 ? 1 : Math.min(1, (now - born) / FORMS);
    const there = up * Math.min(1, frame.woken * 1.4) * Math.max(0, (frame.day - 0.6) / 0.4);
    gl.viewport(0, 0, place.across, place.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (!DAY[place.level].sharp) {
      tear(frame);
      stand(frame);
    }
    fly(frame, there);
    if (DAY[place.level].sharp) light(frame, there);
    gl.bindVertexArray(null);
  };

  return {
    layout,
    fading() {
      const now = performance.now();
      const rising = (from: number) => from > 0 && now - from < FORMS + 100;
      return rising(shown) || rising(born);
    },
    sky,
    life,
    dispose() {
      textures.forEach((one) => gl.deleteTexture(one));
      ground.dispose();
      painted.length = 0;
      gl.deleteFramebuffer(soft.frame);
      buffers.forEach((one) => gl.deleteBuffer(one));
      arrays.forEach((one) => gl.deleteVertexArray(one));
      Object.values(made as Record<string, Program>).forEach(({ program }) => gl.deleteProgram(program));
    },
  };
}
