/**
 * The day's sky on the living sky's canvas (DESIGN.md, Effects; docs/ARCHITECTURE.md, The sky
 * by day): from the same `Frame` as the night's (canvas.ts), the whirl of painted clouds, the
 * sun in its eye, the gaps a click tears, the birds, and what comes by itself: shafts of sun,
 * a sunshower, strangers, and the rainbow halo. The clouds are pictures that are only turned,
 * so nothing is made here: one pass over a buffer of its own, which is laid on the canvas in
 * every frame, and the birds and the weather over it. Where the machine has no
 * graphics chip, none of the whirl is drawn: a still picture of it turns behind the canvas
 * (sky.css), and only birds and torn places are drawn here.
 */
import { COARSE, drawnAt, GRAINS, LOOK, lookAura, seenAt } from "./aura-shader";
import { BIRDS, DROPS, SPREAD, TORN, WHIRL } from "./day-shaders";
import { BIRD, MOST_BIRDS, placeFlock, placeStrangers, type View } from "./flock";
import { WAKE } from "./hand";
import { HALO, momentLevel, SHAFTS, SHOWER } from "./moments";
import { loadPictures } from "./pictures";
import { programs, type Program } from "./programs";
import { DAY, sharpOf } from "./quality";
import { GAPS, RUNS } from "./run";
import type { Frame } from "./sky";
import { drawBirds } from "./sprites";
import { frontShare, RING_LASTS, RING_STRENGTH, smooth as between, WAVE_BY_DAY, WAVE_CROSSES } from "./sun";
import { DROP, layShafts, MOST_DROPS, MOST_SHAFTS, placeMotes, placeShower, sweepShafts } from "./weather";
import { BOOK, DETAIL_ROUND, DRIFT, eyeOf, periodOf, RINGS, runAt, turnAt } from "./whirl";

/** The clouds, and with them the birds, come up over this long, ms: nothing of the day is
    there all at once. */
const FORMS = 700;
/** The shafts of sun fall from the eye to past the window's corner in this long, s. */
const FALLS = 3;
const TAU = 2 * Math.PI;

const frac = (x: number) => x - Math.floor(x);
/** 0 to 1, eased at both ends. */
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** What the sky of a graphics chip draws with, and what that of a processor does. */
const SOURCES = { whirl: WHIRL, spread: SPREAD, birds: BIRDS, drops: DROPS };
const SOFTWARE = { torn: TORN, birds: BIRDS };
type Name = "whirl" | "spread" | "torn" | "birds" | "drops";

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
  "sunlight", "day-pale", "day-blue", "day-deep", "cloud", "cloud-mid", "cloud-shade", "cloud-deep", "gilt", "gold", "haze-day", "bird",
] as const;
type Tone = (typeof TONES)[number];
/** Which of them each uniform of the sky's colours takes. */
const UNIFORMS = {
  u_sunlight: "sunlight", u_pale: "day-pale", u_blue: "day-blue", u_deep: "day-deep",
  u_cloud: "cloud", u_body: "cloud-mid", u_shade: "cloud-shade", u_core: "cloud-deep",
  u_gilt: "gilt", u_haze: "haze-day",
} as const satisfies Record<string, Tone>;

/** Those of them a torn place over the still picture takes. */
const TORN_TONES = ["u_sunlight", "u_pale", "u_blue", "u_deep", "u_cloud"] as const;

/**
 * `small` takes the pictures at half size, as a phone does. `level` is the lowest step the sky
 * may stand at: a machine with no graphics chip starts at the last and never leaves it. Null
 * where the programs or the pictures cannot be had: the still picture stands then.
 */
export async function makeDay(gl: WebGL2RenderingContext, read: Read, small: boolean, level = 0): Promise<Day | null> {
  const whole = DAY[level].sharp > 0;
  const made = await programs<Name>(gl, (whole ? SOURCES : SOFTWARE) as Record<Name, typeof WHIRL>);
  if (!made) return null;
  const pictures = await loadPictures(whole ? ["near", "mid", "far", "detail"] : ["detail"], small && whole);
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

  // Units 2 to 7: 0 and 1 are the night's. The detail is the last of the pictures.
  const UNIT = { near: 2, mid: 3, distant: 4, fine: 5, soft: 6, birds: 7 };
  const units = whole ? [UNIT.near, UNIT.mid, UNIT.distant, UNIT.fine] : [UNIT.fine];
  const painted = pictures.map((picture, at) => {
    const one = texture(units[at], gl.REPEAT, gl.LINEAR_MIPMAP_NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    picture.close?.();
    return one;
  });
  const birdSheet = texture(UNIT.birds, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);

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
  // Room after the birds for the aura's grains of gold, which are drawn with them.
  const flock = instanced((MOST_BIRDS + GRAINS) * BIRD);
  const strangers = instanced(MOST_BIRDS * BIRD);
  // A drop takes as many floats as a bird.
  const weather = instanced(MOST_DROPS * DROP);

  // ——— The shafts of sun: laid once for their moment, then only swept on ———

  const laid = new Float32Array(MOST_SHAFTS * 4);
  const shafts = new Float32Array(MOST_SHAFTS * 4);
  let laidFor = -1;
  let laidCount = 0;
  /** How far the shafts have fallen from the pole, CSS px; 0, there are none. */
  let fallen = 0;

  // ——— The place and the colours ———

  let place: Place | null = null;
  let eye = 0;
  let far = 0;
  let stale = true;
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
    laidFor = -1;
  };

  // ——— What moves in a frame, written over for each ———

  const rings = new Float32Array(RINGS.length * 4);
  const bands = new Float32Array(RINGS.flatMap((ring) => ring.band));
  const kinds = new Float32Array(RINGS.flatMap((ring) => [periodOf(ring.sheet), ring.pale, ring.run / 360, 0]));
  const stirred = new Float32Array(WAKE * 4);
  const gaps = new Float32Array(GAPS * 4);
  const hole = new Float32Array(4);
  /** The look of the aura in this frame (aura-shader.ts), and what of it was last painted. */
  const aura = new Float32Array(8);
  const auraPainted = new Float32Array(2);
  const hushAt = new Float32Array(16);
  const hush = new Float32Array(16);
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

  /** How strongly the frame's moment stands, if it is of `kind`. */
  const standing = (frame: Frame, kind: number) =>
    frame.moment.kind === kind ? momentLevel(kind, frame.moment.age) * frame.moment.strength : 0;

  const light = (frame: Frame) => {
    const { moment } = frame;
    if (moment.kind !== SHAFTS) {
      shafts.fill(0);
      fallen = 0;
      return;
    }
    if (laidFor !== moment.k) {
      laidFor = moment.k;
      laidCount = layShafts(laid, moment.k, place!.view, frame.keeps, small);
    }
    sweepShafts(shafts, laid, laidCount, moment.age, standing(frame, SHAFTS));
    fallen = eye * 0.5 + (far - eye * 0.5 + 200) * smooth(moment.age / FALLS);
  };

  const reckon = (frame: Frame) => {
    ride(frame);
    light(frame);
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

  /** How strongly the halo stands: of itself, and in full with the great wave of gold; never
      behind the open book. */
  const halo = (frame: Frame) => {
    const waved =
      frame.wave >= 0 && !frame.small ? Math.min(1, frame.wave / 0.4) * Math.min(1, (WAVE_BY_DAY - frame.wave) / 1.2) : 0;
    return Math.max(standing(frame, HALO), waved) * (1 - frame.dim) * frame.woken * Math.max(0, frame.day * 2 - 1);
  };

  const paint = (frame: Frame) => {
    const { view } = place!;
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
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform2f(of.at.u_buf, soft.width, soft.height);
    gl.uniform1f(of.at.u_zoom, soft.width / view.width);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_scale, view.scale);
    gl.uniform1f(of.at.u_eye, eye * (1 + 0.36 * widening(frame)));
    gl.uniform1f(of.at.u_far, far);

    // No depth parts from another behind the open book.
    const aside = 1 - frame.dim;
    RINGS.forEach((ring, at) => {
      rings[at * 4] = frac(frame.mist / ring.turn + (ring.leap * frame.surged) / TAU + ring.at[0]);
      rings[at * 4 + 1] = frac((DRIFT * frame.mist) / periodOf(ring.sheet) + ring.at[1]);
      rings[at * 4 + 2] = -frame.x * ring.shift * aside || 0;
      rings[at * 4 + 3] = -frame.y * ring.shift * aside || 0;
    });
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
    gl.uniform1f(of.at.u_halo, halo(frame));
    gl.uniform1f(of.at.u_around, Math.hypot(BOOK.half, BOOK.tall) * view.scale + BOOK.clear);
    gl.uniform1f(of.at.u_front, front(frame));
    gl.uniform2f(of.at.u_waved, ...gilding(frame));

    gl.uniform4fv(of.at.u_shaft, shafts);
    gl.uniform2f(of.at.u_shafts, fallen, frame.moment.age);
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
    // The grain of chance stays bound to its unit (canvas.ts).
    gl.uniform1i(of.at.u_grain, 1);
    lit(of);
    // Fewer and coarser on a phone.
    gl.uniform3f(of.at.u_flow, aura[LOOK.time], aura[LOOK.lift], small ? COARSE : 1);
    for (const [uniform, name] of Object.entries(UNIFORMS)) tone(of.at[uniform], name);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** The aura's look in this frame. */
  const lit = (of: Program) => gl.uniform4f(of.at.u_look, aura[LOOK.reach], aura[LOOK.floor], aura[LOOK.bright], aura[LOOK.crown]);

  /** The buffer laid over the canvas, `level` strong, with the aura as it stands now. */
  const over = (frame: Frame, level: number) => {
    const { view, ratio } = place!;
    gl.viewport(0, 0, place!.across, place!.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(made.spread.program);
    gl.uniform1i(made.spread.at.u_soft, UNIT.soft);
    gl.uniform1f(made.spread.at.u_level, level);
    gl.uniform2f(made.spread.at.u_res, place!.across, place!.down);
    const of = made.spread;
    gl.uniform1f(of.at.u_sun, frame.day);
    gl.uniform1f(of.at.u_far, far);
    gl.uniform1f(of.at.u_ratio, ratio);
    gl.uniform3f(of.at.u_place, view.x * ratio, view.y * ratio, 1000 * view.scale * ratio);
    lit(of);
    for (let at = 0; at < 16; at++) hushAt[at] = frame.hush[at] * ratio;
    gl.uniform4fv(of.at.u_hush, hushAt);
    gl.uniform2f(of.at.u_gone, drawnAt(frame.dim), aura[LOOK.breath]);
    gl.uniform1f(of.at.u_shown, aura[LOOK.bright] > 0 ? seenAt(frame.dim) : 0);
    // Once round in three minutes, as the streamers by night.
    gl.uniform2f(of.at.u_rays, frac(aura[LOOK.time] / 180), aura[LOOK.lift]);
    tone(of.at.u_sunlight, "sunlight");
    tone(of.at.u_gilt, "gilt");
    tone(of.at.u_cloud, "cloud");
    tone(of.at.u_blue, "day-blue");
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const sky = (frame: Frame) => {
    if (!place || !place.view.scale) return;
    const { sharp, every } = DAY[place.level];
    if (!sharp) return;
    const now = performance.now();
    shown ||= now;
    // Where the sky wakes, its clouds rise from the eye; where it stands awake already, as
    // after a change of theme, they come up.
    const level = frame.woken < 1 ? 1 : Math.min(1, (now - shown) / FORMS);
    reckon(frame);
    lookAura(aura, frame.aura, frame.mist, frame.woken, frame.stretch);
    // Drawn anew every so many frames; in each while anything but the slow turning happens. It
    // holds while the book moves, but for the wave of gold, which sets out as the book opens.
    const urgent =
      running || open || awake || frame.wave >= 0 || (frame.day > 0 && frame.day < 1) || frame.woken < 1 || frame.stretch > 0 ||
      frame.dim !== dimmed || frame.aura.breath >= 0 || auraPainted[0] !== aura[LOOK.floor] || auraPainted[1] !== aura[LOOK.lift];
    if (stale || (frame.busy ? frame.wave >= 0 : urgent || tick++ % every === 0)) {
      paint(frame);
      stale = false;
      dimmed = frame.dim;
      // The floor of its gaps says its strength, and nothing of its breathing.
      auraPainted[0] = aura[LOOK.floor];
      auraPainted[1] = aura[LOOK.lift];
    }
    over(frame, level);
  };

  /** So many birds of a list, and after them so many grains of the aura's gold. */
  const birds = (list: WebGLVertexArrayObject, count: number, level: number, grains = 0, gold = 0, time = 0) => {
    if (!(count + grains) || level <= 0) return;
    const { view } = place!;
    const of = made.birds;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform1f(of.at.u_level, level);
    gl.uniform1i(of.at.u_sheet, UNIT.birds);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_far, Math.hypot(view.width, view.height) / 2);
    tone(of.at.u_warm, "sunlight");
    tone(of.at.u_gold, "gilt");
    gl.uniform1i(of.at.u_flocked, count);
    gl.uniform1f(of.at.u_grains, gold);
    gl.uniform1f(of.at.u_rise, aura[LOOK.lift]);
    gl.uniform1f(of.at.u_time, time);
    gl.uniform1f(of.at.u_tall, 1000 * view.scale);
    gl.uniform1f(of.at.u_ratio, 1);
    lit(of);
    gl.uniform4fv(of.at.u_hush, hush);
    const bird = TONES.indexOf("bird") * 4;
    gl.uniform4f(of.at.u_tone, tones[bird], tones[bird + 1], tones[bird + 2], tones[bird + 3]);
    gl.bindVertexArray(list);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count + grains);
  };

  const fill = (of: ReturnType<typeof instanced>, count: number) => {
    if (!count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, of.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, of.data, 0, count * BIRD);
  };

  /** Where no whirl is drawn here, the torn places over the still picture. */
  const tear = (frame: Frame) => {
    const { view } = place!;
    ride(frame);
    if (!open) return;
    const of = made.torn;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_scale, view.scale);
    gl.uniform1f(of.at.u_far, far);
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

  /** The sunshower's drops and glitter, or the motes in the shafts. */
  const fallOf = (frame: Frame, level: number) => {
    const { view } = place!;
    const { kind, k, age, strength } = frame.moment;
    let count = 0;
    if (kind === SHOWER) count = placeShower(weather.data, k, age, strength, view, eye, frame.keeps, small);
    else if (kind === SHAFTS) count = placeMotes(weather.data, shafts, laidCount, k, age, view, eye, frame.keeps, small);
    if (!count || level <= 0) return;
    fill(weather, count);
    const of = made.drops;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform1f(of.at.u_level, level * (1 - frame.dim));
    tone(of.at.u_light, "cloud");
    tone(of.at.u_warm, "sunlight");
    tone(of.at.u_edge, "day-deep");
    tone(of.at.u_gilt, "gilt");
    gl.bindVertexArray(weather.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  const life = (frame: Frame) => {
    if (!place || !place.view.scale) return;
    const { view } = place;
    const now = performance.now();
    born ||= now;
    // They come as the light does, out of the haze where the sky stands awake already.
    const up = frame.woken < 1 ? 1 : Math.min(1, (now - born) / FORMS);
    const there = up * Math.min(1, frame.woken * 1.4) * Math.max(0, (frame.day - 0.6) / 0.4);
    gl.viewport(0, 0, place.across, place.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (!DAY[place.level].sharp) tear(frame);

    const count = placeFlock(flock.data, frame.flock, frame.time, view, frame.keeps, frame.hand, frame.small ? -1 : frame.wave);
    fill(flock, count);
    const passing = placeStrangers(strangers.data, frame.flight.age, frame.flight.seed, view, frame.keeps, frame.hand);
    fill(strangers, passing);
    // Behind the open book the strangers come by at half light, hazier.
    hush.set(frame.hush);
    // The grains rise in the aura where the card draws it, and rise with the flock.
    const gold = DAY[place.level].sharp ? aura[LOOK.grains] * seenAt(frame.dim) * there : 0;
    birds(flock.array, count, there * (1 - 0.55 * frame.dim), gold > 0 ? GRAINS : 0, gold, frame.mist);
    birds(strangers.array, passing, there * (1 - 0.5 * frame.dim));
    if (DAY[place.level].sharp) fallOf(frame, there);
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
      painted.length = 0;
      gl.deleteFramebuffer(soft.frame);
      buffers.forEach((one) => gl.deleteBuffer(one));
      arrays.forEach((one) => gl.deleteVertexArray(one));
      Object.values(made as Record<string, Program>).forEach(({ program }) => gl.deleteProgram(program));
    },
  };
}
