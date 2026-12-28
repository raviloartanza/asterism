/**
 * The day's sky on the living sky's canvas (DESIGN.md, Effects; docs/ARCHITECTURE.md, The sky
 * by day): from the same `Frame` as the night's (canvas.ts), clouds at three heights, high
 * streaks, rays, the rainbow halo, birds, and dandelion seeds. The clouds and the streaks are
 * made once, a little in each frame, and then only turned; what is soft is drawn on a small
 * buffer, and what is fine at full size over it. Where the machine has no graphics chip, none
 * of that is made: a still picture of the clouds turns behind the canvas (sky.css), and only
 * birds, seeds, and gusts are drawn here.
 */
import { composePuffs, composeRays, composeStreaks, composeVeils, EXTENT, PUFF, RAY_STEPS, STREAK } from "./day-art";
import { BIRDS, DENSITY, LIGHT, NOISE_BAKE, PUFF_OPEN, PUFFS, SEEDS, SOFT, SPREAD, STREAK_BAKE, STREAK_VERTICES } from "./day-shaders";
import { WAVE_BY_DAY } from "./dawn";
import { DAWN_STOPS, dawnRamp, haloAt, morningAt, RAMP } from "./dawn-light";
import { BIRD, MOST_BIRDS, placeFlock, placeStrangers, type View } from "./flock";
import { gustShape, GUSTS } from "./gust";
import { WAKE } from "./hand";
import { programs, type Program } from "./programs";
import { STEPS } from "./quality";
import { MOST_SEEDS, placeSeeds, SEED, seedsFor } from "./seeds";
import type { Frame } from "./sky";
import { drawBirds, drawSeeds } from "./sprites";

/** The noise the clouds are torn with, and the picture it is made on, px. */
const NOISE = 256;
/** A cloud picture's side: a wide screen's, and a touch screen's. */
const SIDE = { fine: 1024, touch: 768 };
/** The streaks' picture, round by outward. */
const COMBED = { fine: [2048, 512], touch: [1024, 384] };
/** The parts a cloud picture is made in, one to a job. */
const TILE = 256;
/** How many of those jobs a frame takes. */
const JOBS = 3;
/** The clouds, and with them the birds and the seeds, come up over this long, ms: nothing of
    the day is there all at once. */
const FORMS = 700;
/** The clouds thin out over this long as the last step takes over from them, ms. */
const THINS = 1600;
/** So many seeds come or go in a second as a step asks for another number. */
const DRIFTS = 1.5;
/** How long each height takes to turn once, s: high, middle, low; the rays; the streaks. */
const TURNS = { high: 720, mid: 420, low: 240, rays: 480, streaks: [170, 300] };
/** How far a surge of the sky carries each height on, radians. */
const LEAPS = { high: 0.12, mid: 0.2, low: 0.3, streaks: 0.42 };
/** How much of each height is let be: the higher, the less of its pictures is seen. */
const COVER = [0.07, 0.19, 0.23] as const;
/** The closed book's half size, chart units, and how far beyond its corners the halo stands. */
const BOOK = { half: 370, tall: 500, clear: 44 };
/** The wave of gold by day: how long its front takes to the window's corner, s. */
const ACROSS = 1.2;
const TAU = 2 * Math.PI;

/** How far round a height that turns once in `every` s has come, radians, clockwise (a
    screen's angle grows that way), with the leap of the surges of the sky. */
const turned = (frame: Frame, every: number, leap: number) => ((TAU * frame.mist) / every + leap * frame.surged) % TAU;

/** What the last step draws with: the canvas's own shapes over the still picture. */
const LIFE = { birds: BIRDS, seeds: SEEDS, open: PUFF_OPEN };
const SOURCES = {
  ...LIFE,
  noise: NOISE_BAKE,
  puffs: PUFFS,
  density: DENSITY,
  light: LIGHT,
  streaks: STREAK_BAKE,
  soft: SOFT,
  spread: SPREAD,
};
type Name = keyof typeof SOURCES;

export type Place = {
  /** The pole, and px for one chart unit, CSS px. */
  view: View;
  /** Canvas px to a CSS px. */
  ratio: number;
  /** The canvas, px. */
  across: number;
  down: number;
  level: number;
  /** For the still picture of the clouds (sky-lab): them alone, over black (1) or white (2). */
  bare?: 1 | 2;
};

export type Day = {
  /** The window, the step of quality, or the colours changed. */
  layout(place: Place): void;
  /** Whether all of it is made. */
  ready(): boolean;
  /** Whether something of it is still coming up or going. */
  fading(): boolean;
  /** Draws every soft thing of the day, over what is on the canvas. */
  sky(frame: Frame, shifts: Float32Array): void;
  /** Draws the birds and the seeds. */
  life(frame: Frame, shifts: Float32Array): void;
  dispose(): void;
};

type Read = (name: string, into: Float32Array, at: number) => void;

/** The colours of the styles the day is drawn in (sky.css). */
const TONES = ["cloud", "cloud-shade", "cloud-rim", "ray", "rose", "haze-day", "gilt", "bird", "seed", "seed-shade", "seed-grain"] as const;

/** `level` is the step the sky stands at: steps are only ever lowered, so a sky that starts at the
    last, as on a machine with no graphics chip, never has the rest to compile. */
export async function makeDay(gl: WebGL2RenderingContext, read: Read, fine: boolean, level = 0): Promise<Day | null> {
  const made = await programs<Name>(gl, (STEPS[level].day.soft ? SOURCES : LIFE) as typeof SOURCES);
  if (!made) return null;

  const tones = new Float32Array(TONES.length * 4);
  const tone = (name: (typeof TONES)[number]) => TONES.indexOf(name) * 4;
  const golden = Array.from({ length: DAWN_STOPS.length }, () => new Float32Array(4));
  const morning = Array.from({ length: DAWN_STOPS.length }, () => new Float32Array(4));

  // ——— Pictures ———

  const textures: WebGLTexture[] = [];
  const frames: WebGLFramebuffer[] = [];
  const buffers: WebGLBuffer[] = [];
  const texture = (unit: number, wrapS: number, wrapT: number = wrapS, min: number = gl.LINEAR) => {
    const one = gl.createTexture();
    textures.push(one);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, one);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    return one;
  };
  const room = (width: number, height: number, format: number = gl.RGBA8, data: ArrayBufferView | null = null) => {
    const [kind, channels] =
      format === gl.R8 ? [gl.RED, 1] : format === gl.RG8 ? [gl.RG, 2] : [gl.RGBA, 4];
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, channels === 4 ? 4 : 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, kind, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  };
  const target = (of: WebGLTexture) => {
    const one = gl.createFramebuffer();
    frames.push(one);
    gl.bindFramebuffer(gl.FRAMEBUFFER, one);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, of, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return one;
  };
  const buffer = (data: ArrayBufferView | number, usage: number) => {
    const one = gl.createBuffer();
    buffers.push(one);
    gl.bindBuffer(gl.ARRAY_BUFFER, one);
    gl.bufferData(gl.ARRAY_BUFFER, data as ArrayBufferView, usage);
    return one;
  };
  const arrays: WebGLVertexArrayObject[] = [];
  const array = (of: WebGLBuffer | null, stride: number, parts: readonly number[], divisor = 1) => {
    const one = gl.createVertexArray();
    arrays.push(one);
    gl.bindVertexArray(one);
    if (of) {
      gl.bindBuffer(gl.ARRAY_BUFFER, of);
      let offset = 0;
      parts.forEach((size, at) => {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(at, divisor);
        // Each begins at the next four.
        offset += 4;
      });
    }
    gl.bindVertexArray(null);
    return one;
  };
  const nothing = array(null, 0, []);

  // Units 2 to 9: 0 and 1 are the night's.
  const UNIT = { sky: 2, noise: 3, low: 4, mid: 5, high: 6, streaks: 7, rays: 8, work: 9, birds: 10, seeds: 11 };
  const ramp = texture(UNIT.sky, gl.CLAMP_TO_EDGE);
  room(RAMP, 2);
  const noise = texture(UNIT.noise, gl.REPEAT, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  room(NOISE, NOISE);
  const noiseTarget = target(noise);
  const rays = texture(UNIT.rays, gl.REPEAT, gl.CLAMP_TO_EDGE);
  room(RAY_STEPS, 1, gl.R8, composeRays());
  const birdSheet = texture(UNIT.birds, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  const seedSheet = texture(UNIT.seeds, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);

  // ——— The birds and the seeds, placed anew for each frame into the same arrays ———

  const flockData = new Float32Array(MOST_BIRDS * BIRD);
  const strangerData = new Float32Array(MOST_BIRDS * BIRD);
  const seedData = new Float32Array(MOST_SEEDS * SEED);
  const flockBuffer = buffer(flockData.byteLength, gl.DYNAMIC_DRAW);
  const strangerBuffer = buffer(strangerData.byteLength, gl.DYNAMIC_DRAW);
  const seedBuffer = buffer(seedData.byteLength, gl.DYNAMIC_DRAW);
  const flockArray = array(flockBuffer, BIRD, [4, 4]);
  const strangerArray = array(strangerBuffer, BIRD, [4, 4]);
  const seedArray = array(seedBuffer, SEED, [4, 4]);

  // ——— What is made once, a job at a time ———

  const side = fine ? SIDE.fine : SIDE.touch;
  const combed = fine ? COMBED.fine : COMBED.touch;
  let extent = EXTENT;
  let layers: WebGLTexture[] = [];
  /** Those being made: the ones there are stay until these are whole. */
  let fresh: WebGLTexture[] = [];
  let streaks: WebGLTexture | null = null;
  let streakTarget: WebGLFramebuffer | null = null;
  let jobs: (() => void)[] = [];
  let formedAt = 0;
  /** What the jobs write into while the clouds are made; freed after. */
  let work: { shape: WebGLTexture; shapeTarget: WebGLFramebuffer; density: WebGLTexture; densityTarget: WebGLFramebuffer } | null = null;

  const draws = (program: Program, into: WebGLFramebuffer, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, width, height);
    gl.useProgram(program.program);
  };

  /** The same program over every part of a cloud picture, a job to a part. */
  const tiled = (make: () => void) => {
    const parts: (() => void)[] = [];
    for (let y = 0; y < side; y += TILE)
      for (let x = 0; x < side; x += TILE)
        parts.push(() => {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(x, y, TILE, TILE);
          make();
          gl.bindVertexArray(nothing);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
        });
    return parts;
  };

  const veils = composeVeils();
  const cloudJobs = (of: 0 | 1 | 2, unit: number, into: number) => {
    let ownTarget: WebGLFramebuffer;
    const jobs = [
      () => {
        const own = texture(unit, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
        room(side, side);
        ownTarget = target(own);
        fresh[into] = own;
        // The high veils are combed where they are made, and need no puffs.
        if (of === 2) return;
        const puffs = composePuffs(of);
        const half = side / 2;
        const data = buffer(puffs, gl.STATIC_DRAW);
        const list = array(data, PUFF, [4, 2]);
        draws(made.puffs, work!.shapeTarget, half, half);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(made.puffs.at.u_extent, baked);
        gl.bindVertexArray(list);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, puffs.length / PUFF);
        gl.disable(gl.BLEND);
      },
      ...tiled(() => {
        draws(made.density, work!.densityTarget, side, side);
        gl.activeTexture(gl.TEXTURE0 + UNIT.work);
        gl.bindTexture(gl.TEXTURE_2D, work!.shape);
        gl.uniform1i(made.density.at.u_shape, UNIT.work);
        gl.uniform1i(made.density.at.u_noise, UNIT.noise);
        gl.uniform1f(made.density.at.u_side, side);
        gl.uniform1f(made.density.at.u_extent, baked);
        gl.uniform1i(made.density.at.u_layer, of);
        gl.uniform4fv(made.density.at.u_veil, veils.at);
        gl.uniform2fv(made.density.at.u_broad, veils.size);
      }),
      ...tiled(() => {
        draws(made.light, ownTarget, side, side);
        gl.activeTexture(gl.TEXTURE0 + UNIT.work);
        gl.bindTexture(gl.TEXTURE_2D, work!.density);
        gl.uniform1i(made.light.at.u_density, UNIT.work);
        gl.uniform1f(made.light.at.u_side, side);
        gl.uniform1f(made.light.at.u_extent, baked);
        gl.uniform1i(made.light.at.u_layer, of);
      }),
      // Its smaller sizes, which give each cloud the soft breath of vapour round it.
      () => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, fresh[into]);
        gl.generateMipmap(gl.TEXTURE_2D);
      },
    ];
    return jobs;
  };

  const streakJobs = (count: number) => {
    const list = composeStreaks(count);
    const data = buffer(list, gl.STATIC_DRAW);
    // The same attributes twice over: each streak is drawn again a turn back.
    const drawn = array(data, STREAK, [4, 4, 4], 2);
    return [
      () => {
        const [width, height] = combed;
        if (!streaks) {
          streaks = texture(UNIT.streaks, gl.REPEAT, gl.CLAMP_TO_EDGE);
          room(width, height, gl.RG8);
          streakTarget = target(streaks);
        }
        draws(made.streaks, streakTarget!, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
        gl.uniform1i(made.streaks.at.u_noise, UNIT.noise);
        gl.bindVertexArray(drawn);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STREAK_VERTICES, count * 2);
        gl.disable(gl.BLEND);
      },
    ];
  };

  const noiseJob = () => {
    draws(made.noise, noiseTarget, NOISE, NOISE);
    gl.uniform1f(made.noise.at.u_side, NOISE);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0 + UNIT.noise);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const free = () => {
    if (!work) return;
    gl.deleteTexture(work.shape);
    gl.deleteTexture(work.density);
    gl.deleteFramebuffer(work.shapeTarget);
    gl.deleteFramebuffer(work.densityTarget);
    work = null;
  };

  /** The new clouds take the place of the old, which thin out first: theirs may be a smaller
      sky than the window now shows, and nothing is to appear at once. */
  const swap = () => {
    if (layers.length) {
      changing ||= performance.now();
      // Asked for again until the old are gone.
      if (performance.now() - changing < FORMS) return void jobs.unshift(swap);
      formedAt = performance.now();
      changing = 0;
    }
    layers.forEach((one) => gl.deleteTexture(one));
    layers = fresh;
    fresh = [];
    extent = baked;
    free();
  };

  const bake = (streaksFor: number) => {
    fresh.forEach((one) => gl.deleteTexture(one));
    fresh = [];
    free();
    const shape = texture(UNIT.work, gl.CLAMP_TO_EDGE);
    room(side / 2, side / 2);
    const density = texture(UNIT.work, gl.CLAMP_TO_EDGE);
    room(side, side);
    work = { shape, density, shapeTarget: target(shape), densityTarget: target(density) };
    jobs = [
      noiseJob,
      ...cloudJobs(0, UNIT.low, 0),
      ...cloudJobs(1, UNIT.mid, 1),
      ...cloudJobs(2, UNIT.high, 2),
      ...streakJobs(streaksFor),
      swap,
    ];
  };

  // ——— The soft buffer ———

  const soft = { texture: texture(UNIT.work, gl.CLAMP_TO_EDGE), frame: null as WebGLFramebuffer | null, width: 0, height: 0 };
  soft.frame = target(soft.texture);

  // ——— The place ———

  let place: Place | null = null;
  let baked = 0;
  let stale = true;
  let tick = 0;
  let touchScreen = !fine;
  /** When the clouds began to thin out for new ones; 0 while they do not. */
  let changing = 0;
  /** When the clouds began to thin out for the last step; 0 while they do not. */
  let leaving = 0;
  /** When the birds and the seeds were first drawn, when last, and how many seeds. */
  let born = 0;
  let lived = 0;
  let many = -1;

  const step = () => STEPS[place!.level].day;
  const whole = () => layers.length > 0;

  /** The colours as the styles have them now. */
  const colours = () => {
    TONES.forEach((name, at) => read(`--sky-${name}`, tones, at * 4));
    golden.forEach((into, at) => read(`--sky-dawn-${at}`, into, 0));
    morning.forEach((into, at) => read(`--sky-morning-${at}`, into, 0));
    gl.activeTexture(gl.TEXTURE0 + UNIT.sky);
    gl.bindTexture(gl.TEXTURE_2D, ramp);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RAMP, 2, gl.RGBA, gl.UNSIGNED_BYTE, dawnRamp(golden, morning));

    const rgb = (name: (typeof TONES)[number]) =>
      `rgb(${[0, 1, 2].map((channel) => Math.round(tones[tone(name) + channel] * 255)).join(" ")})`;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [unit, sheet, picture] of [
      [UNIT.birds, birdSheet, drawBirds()],
      [UNIT.seeds, seedSheet, drawSeeds({ hair: rgb("seed"), shade: rgb("seed-shade"), grain: rgb("seed-grain") })],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
  };

  const layout = (next: Place) => {
    if (next.level !== place?.level) leaving = !STEPS[next.level].day.soft && whole() ? performance.now() : 0;
    place = next;
    touchScreen = !fine;
    colours();
    const { view, level } = next;
    const { soft: per, streaks: share } = STEPS[level].day;
    if (per && view.scale) {
      const far = Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y));
      const reach = Math.max(EXTENT, Math.ceil((far / view.scale) * 0.0103) * 100);
      if (reach !== baked) {
        baked = reach;
        bake(Math.round((view.width < 600 ? 45 : touchScreen ? 70 : 120) * share));
      }

      const width = Math.max(1, Math.round(view.width / per));
      const height = Math.max(1, Math.round(view.height / per));
      if (width !== soft.width || height !== soft.height) {
        soft.width = width;
        soft.height = height;
        gl.activeTexture(gl.TEXTURE0 + UNIT.work);
        gl.bindTexture(gl.TEXTURE_2D, soft.texture);
        room(width, height);
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    stale = true;
  };

  // ——— One frame ———

  const stirred = new Float32Array(WAKE * 4);
  const gusted = new Float32Array(GUSTS * 4);
  const shiftAt = new Float32Array(6);
  const one = new Float32Array(4);

  const three = (at: WebGLUniformLocation | null, name: (typeof TONES)[number]) => {
    const from = tone(name);
    gl.uniform3f(at, tones[from], tones[from + 1], tones[from + 2]);
  };

  /** How far the wave of gold has come from the pole, CSS px; below 0, none. */
  const front = (wave: number) => {
    if (wave < 0 || wave > ACROSS) return -1;
    const { view } = place!;
    const far = Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y));
    const from = BOOK.half * view.scale * 0.6;
    return from + (wave / ACROSS) * (far + 160 - from);
  };

  /** Each gust where it has drifted to, and how far open it is. */
  const drifted = (frame: Frame) => {
    const { view } = place!;
    for (let at = 0; at < GUSTS; at++) {
      const age = frame.gusts[at * 4 + 2];
      if (age < 0 || !frame.ebb[at]) {
        gusted.fill(0, at * 4, at * 4 + 4);
        continue;
      }
      let x = frame.gusts[at * 4];
      let y = frame.gusts[at * 4 + 1];
      if (!frame.calm) {
        // Clockwise with the sky, a little quicker than it.
        const dx = x - view.x;
        const dy = y - view.y;
        const turn = (age * 26) / Math.max(220, Math.hypot(dx, dy));
        x = view.x + dx * Math.cos(turn) - dy * Math.sin(turn);
        y = view.y + dx * Math.sin(turn) + dy * Math.cos(turn);
      }
      gusted[at * 4] = x;
      gusted[at * 4 + 1] = y;
      gusted[at * 4 + 2] = frame.across[at] / 2;
      gusted[at * 4 + 3] = gustShape(age, frame.gusts[at * 4 + 3]) * frame.ebb[at];
    }
  };

  const spread = (frame: Frame, shifts: Float32Array) => {
    const { view } = place!;
    const of = made.soft;
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft.frame);
    gl.viewport(0, 0, soft.width, soft.height);
    gl.disable(gl.BLEND);
    gl.useProgram(of.program);
    const far = Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y));
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform2f(of.at.u_buf, soft.width, soft.height);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_scale, view.scale);
    gl.uniform1f(of.at.u_far, far);
    gl.uniform1f(of.at.u_extent, extent);
    gl.uniform1f(of.at.u_bare, place!.bare ?? 0);
    // The heights part from one another as the pointer crosses: the lowest moves farthest.
    for (let depth = 0; depth < 3; depth++) {
      shiftAt[depth * 2] = shifts[depth * 2];
      shiftAt[depth * 2 + 1] = shifts[depth * 2 + 1];
    }
    gl.uniform2fv(of.at.u_shift, shiftAt);
    gl.uniform1i(of.at.u_sky, UNIT.sky);
    gl.uniform1i(of.at.u_noise, UNIT.noise);
    gl.uniform1i(of.at.u_low, UNIT.low);
    gl.uniform1i(of.at.u_mid, UNIT.mid);
    gl.uniform1i(of.at.u_high, UNIT.high);
    gl.uniform1i(of.at.u_streaks, UNIT.streaks);
    gl.uniform1i(of.at.u_rays, UNIT.rays);
    gl.uniform4f(
      of.at.u_turn,
      turned(frame, TURNS.high, LEAPS.high),
      turned(frame, TURNS.mid, LEAPS.mid),
      turned(frame, TURNS.low, LEAPS.low),
      turned(frame, TURNS.rays, 0),
    );
    gl.uniform2f(
      of.at.u_combed,
      turned(frame, TURNS.streaks[0], LEAPS.streaks),
      turned(frame, TURNS.streaks[1], LEAPS.streaks * 0.6),
    );
    gl.uniform1f(of.at.u_morning, morningAt(frame.time));
    gl.uniform1f(of.at.u_time, frame.mist);
    gl.uniform1f(of.at.u_woken, frame.woken);
    gl.uniform1f(of.at.u_sun, frame.day);
    gl.uniform1f(of.at.u_dim, frame.dim);
    gl.uniform1f(of.at.u_stretch, frame.stretch);
    // On arrival they part from the middle as the sky wakes; made while it is awake already,
    // as in a sky that stands, they come up.
    const since = (performance.now() - formedAt) / FORMS;
    const risen = frame.woken < 1 ? 1 : Math.min(1, since);
    const formed = changing ? Math.max(0, 1 - (performance.now() - changing) / FORMS) : risen;
    gl.uniform1f(of.at.u_form, whole() ? formed : 0);
    gl.uniform1f(of.at.u_breath, 0.5 + 0.5 * Math.cos((TAU * frame.time) / 12));
    // The halo comes of itself, and in full with the wave of gold; never behind the open book.
    const waved = frame.wave >= 0 ? Math.min(1, frame.wave / 0.4) * Math.min(1, (WAVE_BY_DAY - frame.wave) / 1.2) : 0;
    const halo = Math.max(haloAt(frame.time), waved) * (1 - frame.dim);
    gl.uniform1f(of.at.u_halo, halo * frame.woken * Math.max(0, frame.day * 2 - 1));
    gl.uniform1f(of.at.u_ring, Math.hypot(BOOK.half, BOOK.tall) * view.scale + BOOK.clear);
    gl.uniform1f(of.at.u_front, front(frame.wave));

    let awake = 0;
    for (let at = 0; at < WAKE; at++) {
      for (let part = 0; part < 4; part++) stirred[at * 4 + part] = frame.hand.dust[at * 4 + part];
      if (frame.hand.glow[at] > 0 || stirred[at * 4 + 2] || stirred[at * 4 + 3]) awake = 1;
    }
    gl.uniform4fv(of.at.u_stir, stirred);
    gl.uniform1fv(of.at.u_glow, frame.hand.glow);
    gl.uniform1f(of.at.u_reach, frame.hand.reach);
    gl.uniform1f(of.at.u_awake, awake);
    gl.uniform1f(of.at.u_calm, frame.calm ? 1 : 0);
    drifted(frame);
    gl.uniform4fv(of.at.u_gust, gusted);
    gl.uniform3f(of.at.u_cover, COVER[0], COVER[1], COVER[2]);
    three(of.at.u_lit, "cloud");
    three(of.at.u_shade, "cloud-shade");
    three(of.at.u_rim, "cloud-rim");
    three(of.at.u_ray, "ray");
    three(of.at.u_rose, "rose");
    three(of.at.u_haze, "haze-day");
    three(of.at.u_gilt, "gilt");
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const bound = (unit: number, of: WebGLTexture | null | undefined) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, of ?? null);
  };

  /** The small buffer laid over the canvas, `level` strong. */
  const over = (level: number) => {
    gl.viewport(0, 0, place!.across, place!.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(made.spread.program);
    gl.activeTexture(gl.TEXTURE0 + UNIT.work);
    gl.bindTexture(gl.TEXTURE_2D, soft.texture);
    gl.uniform1i(made.spread.at.u_soft, UNIT.work);
    gl.uniform1f(made.spread.at.u_level, level);
    gl.uniform2f(made.spread.at.u_res, place!.across, place!.down);
    gl.bindVertexArray(nothing);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  };

  const sky = (frame: Frame, shifts: Float32Array) => {
    if (!place || !place.view.scale) return;
    const { soft: per, every } = step();
    if (!per) {
      // The clouds last made thin out while the still picture comes up behind them.
      const left = leaving ? 1 - (performance.now() - leaving) / THINS : 0;
      if (left > 0) over(left);
      else leaving = 0;
      return;
    }
    if (jobs.length && !frame.busy) {
      for (let at = 0; at < JOBS && jobs.length; at++) jobs.shift()!();
      if (!jobs.length) formedAt ||= performance.now();
      stale = true;
    }
    gl.activeTexture(gl.TEXTURE0);
    // Drawn anew every so many frames; at once where the hand, a gust, or the sun is at work.
    const forming = (whole() && performance.now() - formedAt < FORMS + 100) || changing > 0;
    const urgent =
      frame.hand.glow[0] > 0 || frame.wave >= 0 || (frame.day > 0 && frame.day < 1) || frame.woken < 1 || frame.stretch > 0 || forming;
    if (stale || (!frame.busy && (urgent || tick++ % every === 0))) {
      // The pictures stay bound to their units; a job may have moved one.
      bound(UNIT.sky, ramp);
      bound(UNIT.noise, noise);
      bound(UNIT.low, layers[0]);
      bound(UNIT.mid, layers[1]);
      bound(UNIT.high, layers[2]);
      bound(UNIT.streaks, streaks);
      bound(UNIT.rays, rays);
      spread(frame, shifts);
      stale = false;
    }

    over(1);
  };

  const sprites = (of: Program, unit: number, list: WebGLVertexArrayObject, count: number, level: number) => {
    if (!count || level <= 0) return;
    const { view } = place!;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_css, view.width, view.height);
    gl.uniform1f(of.at.u_level, level);
    gl.uniform1i(of.at.u_sheet, unit);
    gl.uniform2f(of.at.u_pole, view.x, view.y);
    gl.uniform1f(of.at.u_far, Math.hypot(view.width, view.height) / 2);
    three(of.at.u_warm, "cloud-rim");
    const bird = tone("bird");
    gl.uniform4f(of.at.u_tone, tones[bird], tones[bird + 1], tones[bird + 2], tones[bird + 3]);
    gl.bindVertexArray(list);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  const fill = (of: WebGLBuffer, data: Float32Array, count: number, stride: number) => {
    if (!count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, of);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride);
  };

  const life = (frame: Frame, shifts: Float32Array) => {
    if (!place || !place.view.scale) return;
    const { view } = place;
    const { seeds, soft: per } = step();
    const now = performance.now();
    born ||= now;
    // They come as the light does, out of the haze where the sky stands awake already.
    const up = frame.woken < 1 ? 1 : Math.min(1, (now - born) / FORMS);
    const there = up * Math.min(1, frame.woken * 1.4) * Math.max(0, (frame.day - 0.6) / 0.4);
    // Another number of seeds is come to one seed at a time.
    const wanted = seedsFor(touchScreen) * seeds;
    const by = (Math.min(100, now - lived) / 1000) * DRIFTS;
    many = many < 0 ? wanted : many + Math.max(-by, Math.min(by, wanted - many));
    lived = now;
    gl.viewport(0, 0, place.across, place.down);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (!per) {
      // No sky of the card's own: a gust covers the still clouds where it opens.
      drifted(frame);
      const of = made.open;
      for (let at = 0; at < GUSTS; at++) {
        if (gusted[at * 4 + 3] <= 0) continue;
        gl.useProgram(of.program);
        gl.uniform2f(of.at.u_css, view.width, view.height);
        for (let part = 0; part < 4; part++) one[part] = gusted[at * 4 + part];
        gl.uniform4fv(of.at.u_gust, one);
        gl.activeTexture(gl.TEXTURE0 + UNIT.sky);
        gl.bindTexture(gl.TEXTURE_2D, ramp);
        gl.uniform1i(of.at.u_sky, UNIT.sky);
        gl.uniform2f(of.at.u_pole, view.x, view.y);
        gl.uniform1f(of.at.u_far, Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y)));
        gl.uniform1f(of.at.u_morning, morningAt(frame.time));
        gl.uniform1f(of.at.u_calm, frame.calm ? 1 : 0);
        gl.uniform1f(of.at.u_faint, 1 - 0.5 * frame.dim);
        three(of.at.u_ray, "ray");
        gl.bindVertexArray(nothing);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    const flying = placeFlock(flockData, frame.flock, frame.time, view, frame.keeps, frame.hand, frame.wave);
    fill(flockBuffer, flockData, flying, BIRD);
    const passing = placeStrangers(strangerData, frame.flight.age, frame.flight.seed, view, frame.keeps, frame.hand);
    fill(strangerBuffer, strangerData, passing, BIRD);
    bound(UNIT.birds, birdSheet);
    bound(UNIT.seeds, seedSheet);
    // Behind the open book the strangers come by at half light, hazier.
    sprites(made.birds, UNIT.birds, flockArray, flying, there * (1 - 0.55 * frame.dim));
    sprites(made.birds, UNIT.birds, strangerArray, passing, there * (1 - 0.5 * frame.dim));

    // The near ones are moved by the pointer as the lowest cloud is; none lies over an open page.
    const count = placeSeeds(seedData, frame.time, view, many, frame.hand, frame.gusts, frame.ebb);
    for (let at = 0; at < count; at++) {
      seedData[at * SEED] += shifts[4];
      seedData[at * SEED + 1] += shifts[5];
    }
    fill(seedBuffer, seedData, count, SEED);
    sprites(made.seeds, UNIT.seeds, seedArray, count, there * (1 - frame.dim));
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  };

  return {
    layout,
    // Not while new ones are being made either: the frames for that are asked for all the same.
    ready: () => !place || !step().soft || (whole() && !jobs.length),
    fading() {
      if (!place) return false;
      const now = performance.now();
      const rising = (from: number) => from > 0 && now - from < FORMS + 100;
      return (step().soft > 0 && rising(formedAt)) || rising(born) || leaving > 0;
    },
    sky,
    life,
    dispose() {
      textures.forEach((one) => gl.deleteTexture(one));
      frames.forEach((one) => gl.deleteFramebuffer(one));
      buffers.forEach((one) => gl.deleteBuffer(one));
      arrays.forEach((one) => gl.deleteVertexArray(one));
      Object.values(made).forEach(({ program }) => gl.deleteProgram(program));
      jobs = [];
    },
  };
}
