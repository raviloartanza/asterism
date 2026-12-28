/**
 * The canvas the living sky is drawn on (WebGL 2, no library). Its stars are those of the
 * first paint, from the same list (trails.ts); its place it takes from where that drawing
 * lies; and its colours from the styles. One frame is drawn from what it is told (sky.ts) and
 * nothing else, so that the same moment can be drawn again. Fetched after the first paint.
 */
import { CHART_BOX } from "./chart-box";
import { WAKE } from "./hand";
import { COMET, cometGap, startComet, startRace, type Laps, type Sight } from "./laps";
import { DUST as GRAIN_OF_DUST, dust, grain, LAP, packLaps, packStars, STAR } from "./pack";
import { COMETS, DUST, FLASH, HAZE, HEADS, LAY, SEGMENTS, SHED, SPARKS, TRAILS } from "./shaders";
import { startingStep, STEPS } from "./quality";
import type { Frame, SkyCanvas, Told } from "./sky";
import { cloudsAt, SHIFT, twoClouds, type Box } from "./time";
import { farAway, isPhone, makeTrails, PHONE_LIFT, shownTrails, starsFor, type View } from "./trails";

/** The most pixels the canvas is drawn at, for its memory's sake: a laptop, and a touch screen. */
const MOST = { fine: 2.9e6, touch: 1.7e6 };
/** Grains of dust for each number of stars a screen draws (trails.ts). */
const GRAINS: Record<number, number> = { 900: 12000, 500: 7000, 350: 4000 };
/** The stars cut with a cross on a phone, and elsewhere. */
const CROSSES = { phone: 6, wide: 12 };
const GRAIN = 256;
/** How long the light over all the stars takes to the window's corner, s. */
const ACROSS = 1.2;
/** How much of the sky is left behind the open book. */
const BEHIND = 1 / 2;

/** A pause, so that what is built does not hold up the page. */
const pause = (ms = 0) => new Promise((done) => setTimeout(done, ms));

type Program = { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };

const SOURCES = { trails: TRAILS, heads: HEADS, dust: DUST, shed: SHED, flash: FLASH, haze: HAZE, lay: LAY };
type Name = keyof typeof SOURCES;

/** The compiled programs, waited for where the browser can compile beside the page. */
async function programs(gl: WebGL2RenderingContext) {
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  const made = Object.entries(SOURCES).map(([name, source]) => {
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, source.vertex],
      [gl.FRAGMENT_SHADER, source.fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return [name, program] as const;
  });
  if (beside)
    while (!gl.isContextLost() && !made.every(([, p]) => gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR)))
      await pause(8);
  const all = {} as Record<Name, Program>;
  for (const [name, program] of made) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const at: Program["at"] = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const uniform = gl.getActiveUniform(program, i)!.name;
      at[uniform.replace("[0]", "")] = gl.getUniformLocation(program, uniform);
    }
    all[name as Name] = { program, at };
  }
  return all;
}

export async function makeCanvas(host: HTMLElement, told: Told): Promise<SkyCanvas | null> {
  // With forced colours the plate gives way to the system's ground (sky.css).
  if (matchMedia("(forced-colors: active)").matches) return null;
  const element = document.createElement("canvas");
  element.className = "sky-canvas";
  const context = element.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!context) return null;
  const gl = context;

  const chartOf = () => host.querySelector<SVGSVGElement>(".sky-depth:not(.sky-pages) > svg");
  if (!chartOf()) return null;
  const trails = makeTrails();
  await pause();

  // ——— The graphics ———

  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const grains = grain(GRAIN);
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  let level = startingStep(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  /** It starts below the first step only where the processor draws. */
  const software = level > 0;
  let made: Record<Name, Program>;
  let arrays: { stars: WebGLVertexArrayObject; dust: WebGLVertexArrayObject; none: WebGLVertexArrayObject };
  let buffers: { stars: WebGLBuffer; laps: WebGLBuffer; dust: WebGLBuffer };
  let grainTexture: WebGLTexture;
  let small: { frame: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number };

  // The stars this window draws, and their laps as they were last written.
  let drawn: number[] = [];
  let lapData = new Float32Array(0);
  let lapVersion = -1;
  let grainsMade = 0;
  let grainsFar = 0;

  const texture = (wrap: number) => {
    const one = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, one);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return one;
  };
  const attribute = (buffer: WebGLBuffer, at: number, stride: number, offset: number, divisor: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(at, divisor);
  };
  const array = (fill: () => void) => {
    const one = gl.createVertexArray();
    gl.bindVertexArray(one);
    fill();
    gl.bindVertexArray(null);
    return one;
  };

  const build = async () => {
    const compiled = await programs(gl);
    if (!compiled) return false;
    made = compiled;
    buffers = { stars: gl.createBuffer(), laps: gl.createBuffer(), dust: gl.createBuffer() };
    arrays = {
      stars: array(() => {
        for (let at = 0; at < 3; at++) attribute(buffers.stars, at, STAR, at * 4, 1);
        attribute(buffers.laps, 3, LAP, 0, 1);
      }),
      dust: array(() => attribute(buffers.dust, 0, GRAIN_OF_DUST, 0, 0)),
      none: gl.createVertexArray(),
    };
    drawn = [];
    grainsMade = 0;
    gl.activeTexture(gl.TEXTURE1);
    grainTexture = texture(gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GRAIN, GRAIN, 0, gl.RGBA, gl.UNSIGNED_BYTE, grains);
    gl.activeTexture(gl.TEXTURE0);
    small = { frame: gl.createFramebuffer(), texture: texture(gl.CLAMP_TO_EDGE), width: 0, height: 0 };
    gl.useProgram(made.haze.program);
    gl.uniform1i(made.haze.at.u_grain, 1);
    return true;
  };
  if (!(await build())) return null;

  // ——— The colours ———

  const probe = document.createElement("span");
  probe.hidden = true;
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const paint = swatch.getContext("2d", { willReadFrequently: true });
  /** A colour of the styles, premultiplied: seen over black and over white. */
  const read = (name: string, into: Float32Array, at: number) => {
    probe.style.color = `var(${name})`;
    const value = getComputedStyle(probe).color;
    const over = (ground: string) => {
      paint!.fillStyle = ground;
      paint!.fillRect(0, 0, 1, 1);
      paint!.fillStyle = value;
      paint!.fillRect(0, 0, 1, 1);
      return paint!.getImageData(0, 0, 1, 1).data;
    };
    const black = over("#000");
    const white = over("#fff");
    for (let channel = 0; channel < 3; channel++) into[at + channel] = black[channel] / 255;
    into[at + 3] = 1 - (white[1] - black[1]) / 255;
  };
  const inks = new Float32Array(16);
  const washes = new Float32Array(16);
  /** The light under the hand, the gold of the wave, the dust and its glint, the haze at its
      thinnest, middling, and thickest, and a cloud's shadow. */
  const TONES = ["lit", "gold", "dust", "glint", "haze-low", "haze", "haze-high", "cloud", "light"] as const;
  const tones = new Float32Array(TONES.length * 4);
  const tone = (name: (typeof TONES)[number]) => TONES.indexOf(name) * 4;
  let day = false;
  /** How long the light behind the book takes to breathe once, s. */
  let breath = 0;

  // ——— The place ———

  let width = 0;
  let height = 0;
  let ratio = 1;
  let view: View = { x: 0, y: 0, scale: 0, width: 0, height: 0 };
  let phone = false;
  let stale = true;
  let count = 0;

  const colours = () => {
    host.append(probe);
    day = document.documentElement.dataset.theme === "light";
    ["blue", "white", "yellow", "orange"].forEach((name, at) => read(`--sky-star-${name}`, inks, at * 4));
    for (let at = 0; at < 4; at++) read(`--sky-wash-${at}`, washes, at * 4);
    TONES.forEach((name, at) => read(`--sky-${name}`, tones, at * 4));
    breath = parseFloat(getComputedStyle(probe).getPropertyValue("--duration-sky-breath"));
    probe.remove();
  };

  /** Which stars and how much dust a window of this size draws. */
  const stars = () => {
    const far = farAway(view);
    const number = starsFor(width, height, !fine);
    phone = isPhone(number);
    const list = shownTrails(trails, far, Math.min(number, STEPS[level].stars));
    if (list.length !== drawn.length || list.some((at, slot) => at !== drawn[slot])) {
      drawn = list;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.stars);
      gl.bufferData(gl.ARRAY_BUFFER, packStars(trails, drawn, phone ? CROSSES.phone : CROSSES.wide), gl.STATIC_DRAW);
      lapData = new Float32Array(drawn.length * LAP);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.laps);
      gl.bufferData(gl.ARRAY_BUFFER, lapData, gl.DYNAMIC_DRAW);
      lapVersion = -1;
    }
    // To the next hundred, so that a window resized by a little keeps its grains.
    const reach = Math.ceil(far / 100) * 100;
    const grainsFor = GRAINS[number];
    if (grainsFor !== grainsMade || reach !== grainsFar) {
      grainsMade = grainsFor;
      grainsFar = reach;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.dust);
      gl.bufferData(gl.ARRAY_BUFFER, dust(grainsFor, reach), gl.STATIC_DRAW);
    }
  };

  const layout = () => {
    colours();
    const from = host.getBoundingClientRect();
    const chart = chartOf()!.getBoundingClientRect();
    width = from.width;
    height = from.height;
    const area = Math.max(1, width * height);
    ratio = Math.min(devicePixelRatio || 1, STEPS[level].ratio, Math.sqrt((fine ? MOST.fine : MOST.touch) / area));
    const across = Math.max(1, Math.round(width * ratio));
    const down = Math.max(1, Math.round(height * ratio));
    if (element.width !== across) element.width = across;
    if (element.height !== down) element.height = down;
    const scale = chart.width / CHART_BOX.width;
    view = { x: chart.left - from.left - CHART_BOX.left * scale, y: chart.top - from.top - CHART_BOX.top * scale, scale, width, height };
    if (scale) stars();

    const smallAcross = Math.ceil(across / (STEPS[level].small || 8));
    const smallDown = Math.ceil(down / (STEPS[level].small || 8));
    if (small.width !== smallAcross || small.height !== smallDown) {
      small.width = smallAcross;
      small.height = smallDown;
      gl.bindTexture(gl.TEXTURE_2D, small.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, smallAcross, smallDown, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small.texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    stale = true;
  };

  // ——— One frame ———

  // Written over every frame, so that a frame makes nothing new.
  const shifts = new Float32Array(6);
  const wakeAt = new Float32Array(WAKE * 4);
  const pushAt = new Float32Array(WAKE * 4);
  const hushAt = new Float32Array(16);
  const scaled = new Float32Array(tones.length);
  const clouds = twoClouds();
  const cloudAt = new Float32Array(8);
  const cometAt = new Float32Array(COMETS * 4);
  const runAt = new Float32Array(COMETS * 4);
  const book = new Float32Array(4);

  const four = (at: WebGLUniformLocation | null, list: Float32Array, from: number) =>
    gl.uniform4f(at, list[from], list[from + 1], list[from + 2], list[from + 3]);

  /** How far the light over all the stars has come from the book's edge, canvas px. */
  const front = (wave: number) => {
    if (wave < 0 || wave > ACROSS) return -1;
    const farthest = Math.hypot(Math.max(view.x, width - view.x), Math.max(view.y, height - view.y));
    return (wave / ACROSS) * (farthest - 370 * view.scale + 80) * ratio;
  };

  /** What the trails and the heads share. */
  const moving = (of: Program, frame: Frame, awake: number, level_: number) => {
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_res, element.width, element.height);
    gl.uniform2f(of.at.u_origin, view.x * ratio, view.y * ratio);
    gl.uniform2fv(of.at.u_shift, shifts);
    gl.uniform1f(of.at.u_scale, view.scale * ratio);
    gl.uniform1f(of.at.u_ratio, ratio);
    gl.uniform1f(of.at.u_time, frame.time);
    gl.uniform1f(of.at.u_surged, frame.surged);
    gl.uniform1f(of.at.u_stretch, frame.stretch);
    gl.uniform1f(of.at.u_woken, frame.woken);
    gl.uniform1f(of.at.u_level, level_);
    gl.uniform1f(of.at.u_day, day ? 1 : 0);
    gl.uniform1f(of.at.u_lift, phone ? PHONE_LIFT : 1);
    gl.uniform4fv(of.at.u_ink, inks);
    gl.uniform4fv(of.at.u_wash, washes);
    four(of.at.u_lit, tones, tone("lit"));
    four(of.at.u_gold, tones, tone("gold"));
    gl.uniform4fv(of.at.u_book, book);
    gl.uniform1f(of.at.u_front, front(frame.wave));
    gl.uniform4fv(of.at.u_hush, hushAt);
    gl.uniform4fv(of.at.u_wake, wakeAt);
    gl.uniform1fv(of.at.u_glow, frame.hand.glow);
    gl.uniform1f(of.at.u_reach, frame.hand.reach * ratio);
    gl.uniform1f(of.at.u_awake, awake);
    gl.uniform4fv(of.at.u_pass, frame.laps.lights);
  };

  const haze = (frame: Frame) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.frame);
    gl.viewport(0, 0, small.width, small.height);
    gl.disable(gl.BLEND);
    const of = made.haze;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_small, small.width, small.height);
    gl.uniform2f(of.at.u_res, element.width, element.height);
    gl.uniform2f(of.at.u_origin, view.x * ratio + shifts[2], view.y * ratio + shifts[3]);
    gl.uniform1f(of.at.u_scale, view.scale * ratio);
    gl.uniform1f(of.at.u_ratio, ratio);
    gl.uniform1f(of.at.u_time, frame.mist);
    gl.uniform1f(of.at.u_coarse, phone ? 1.4 : 1);
    gl.uniform1i(of.at.u_day, day ? 1 : 0);
    if (day) {
      cloudsAt(frame.mist, width, height, clouds);
      for (let at = 0; at < 2; at++) {
        cloudAt[at * 4] = clouds[at].x * ratio;
        cloudAt[at * 4 + 1] = clouds[at].y * ratio;
        cloudAt[at * 4 + 2] = clouds[at].rx * ratio;
        cloudAt[at * 4 + 3] = clouds[at].ry * ratio;
      }
      gl.uniform4fv(of.at.u_cloud, cloudAt);
    }
    gl.bindVertexArray(arrays.none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** The sparks of the comets that are running. */
  const shed = (frame: Frame, level_: number) => {
    let running = 0;
    cometAt.fill(0);
    runAt.fill(0);
    for (const lap of frame.laps.list) {
      if (lap.kind !== COMET || running === COMETS || frame.time >= lap.start + lap.length) continue;
      const star = trails[lap.star];
      const surge = (((25 + 45 * ((star.seed * 7.31) % 1)) * Math.PI) / 180) * frame.surged;
      cometAt.set([star.r * view.scale * ratio, star.head + surge, star.pace, star.depth], running * 4);
      runAt.set([lap.start, lap.length, lap.until, 0], running * 4);
      running++;
    }
    if (!running) return;
    const of = made.shed;
    gl.useProgram(of.program);
    gl.uniform2f(of.at.u_res, element.width, element.height);
    gl.uniform2f(of.at.u_origin, view.x * ratio, view.y * ratio);
    gl.uniform2fv(of.at.u_shift, shifts);
    gl.uniform1f(of.at.u_ratio, ratio);
    gl.uniform1f(of.at.u_time, frame.time);
    gl.uniform1f(of.at.u_level, level_);
    gl.uniform1f(of.at.u_day, day ? 1 : 0);
    gl.uniform4fv(of.at.u_comet, cometAt);
    gl.uniform4fv(of.at.u_run, runAt);
    four(of.at.u_color, tones, tone("gold"));
    gl.bindVertexArray(arrays.none);
    gl.drawArrays(gl.POINTS, 0, running * SPARKS);
  };

  const draw = (frame: Frame) => {
    if (gl.isContextLost() || !view.scale) return;
    const level_ = 1 - (1 - BEHIND) * frame.dim;
    for (let depth = 0; depth < 3; depth++) {
      // No depth parts from another behind the open book.
      shifts[depth * 2] = -frame.x * SHIFT[depth] * ratio * (1 - frame.dim);
      shifts[depth * 2 + 1] = -frame.y * SHIFT[depth] * ratio * (1 - frame.dim);
    }
    let awake = 0;
    for (let at = 0; at < WAKE * 4; at++) wakeAt[at] = frame.hand.wake[at] * ratio;
    for (let at = 0; at < WAKE; at++) if (frame.hand.glow[at] > 0) awake = 1;
    let pushed = 0;
    for (let at = 0; at < WAKE * 4; at++) pushAt[at] = frame.hand.dust[at] * ratio;
    for (let at = 0; at < WAKE; at++) if (frame.hand.dust[at * 4 + 2] || frame.hand.dust[at * 4 + 3]) pushed = 1;
    for (let at = 0; at < 16; at++) hushAt[at] = frame.hush[at] * ratio;
    book[0] = view.x * ratio + shifts[2];
    book[1] = view.y * ratio + shifts[3];
    book[2] = 370 * view.scale * ratio;
    book[3] = 500 * view.scale * ratio;

    if (frame.laps.version !== lapVersion) {
      lapVersion = frame.laps.version;
      packLaps(frame.laps.list, drawn, lapData);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.laps);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lapData);
    }

    // The haze, or by day the clouds' shadows, is drawn every other frame, and not at all while
    // the book moves; at the lightest step it is left out.
    const hazy = STEPS[level].small > 0;
    if (hazy && (stale || (!frame.busy && (count++ & 1) === 0))) {
      stale = false;
      haze(frame);
    }

    gl.viewport(0, 0, element.width, element.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (hazy) {
      // The haze, or by day the clouds' shadows.
      const veil = level_ * Math.min(1, frame.woken * 1.5);
      for (let at = 0; at < tones.length; at++) scaled[at] = tones[at] * veil;
      gl.useProgram(made.lay.program);
      gl.bindTexture(gl.TEXTURE_2D, small.texture);
      gl.uniform2f(made.lay.at.u_res, element.width, element.height);
      gl.uniform1f(made.lay.at.u_day, day ? 1 : 0);
      four(made.lay.at.u_low, scaled, tone(day ? "cloud" : "haze-low"));
      four(made.lay.at.u_mid, scaled, tone("haze"));
      four(made.lay.at.u_high, scaled, tone("haze-high"));
      // The light behind the book breathes: the styles' share of it stands, and a tenth more
      // comes and goes here.
      const lightness = (0.05 + 0.05 * Math.cos((2 * Math.PI * frame.time) / breath)) * (1 - frame.dim);
      four(made.lay.at.u_light, tones, tone("light"));
      const reach = Math.max(view.x, width - view.x, view.y, height - view.y);
      gl.uniform4f(made.lay.at.u_at, view.x * ratio, element.height - view.y * ratio, reach * ratio, lightness);
      gl.bindVertexArray(arrays.none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // By night light is added to light, and never burns past white; by day ink lies on ink.
    if (!day) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const speck = made.dust;
    gl.useProgram(speck.program);
    gl.uniform2f(speck.at.u_res, element.width, element.height);
    gl.uniform2f(speck.at.u_origin, view.x * ratio, view.y * ratio);
    gl.uniform2f(speck.at.u_shift, shifts[2], shifts[3]);
    gl.uniform1f(speck.at.u_scale, view.scale * ratio);
    gl.uniform1f(speck.at.u_ratio, ratio);
    gl.uniform1f(speck.at.u_time, frame.mist);
    gl.uniform1f(speck.at.u_level, level_);
    gl.uniform1f(speck.at.u_woken, frame.woken);
    gl.uniform1f(speck.at.u_day, day ? 1 : 0);
    gl.uniform4fv(speck.at.u_book, book);
    gl.uniform1f(speck.at.u_front, front(frame.wave));
    gl.uniform4fv(speck.at.u_hush, hushAt);
    gl.uniform4fv(speck.at.u_push, pushAt);
    gl.uniform1f(speck.at.u_reach, frame.hand.reach * ratio);
    gl.uniform1f(speck.at.u_awake, pushed);
    four(speck.at.u_tone, tones, tone("dust"));
    four(speck.at.u_glint, tones, tone("glint"));
    four(speck.at.u_gold, tones, tone("gold"));
    gl.bindVertexArray(arrays.dust);
    gl.drawArrays(gl.POINTS, 0, Math.round(grainsMade * STEPS[level].dust));

    gl.bindVertexArray(arrays.stars);
    moving(made.trails, frame, awake, level_);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 2), drawn.length);
    shed(frame, level_);
    gl.bindVertexArray(arrays.stars);
    moving(made.heads, frame, awake, level_);
    gl.uniform1f(made.heads.at.u_twinkle, day ? 0 : 0.3 * frame.woken);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drawn.length);

    for (let at = 0; at < 2; at++) {
      const strength = frame.flash[at * 3 + 2];
      if (strength <= 0) continue;
      const of = made.flash;
      gl.useProgram(of.program);
      gl.uniform2f(of.at.u_res, element.width, element.height);
      gl.uniform3f(of.at.u_at, frame.flash[at * 3] * ratio, frame.flash[at * 3 + 1] * ratio, strength * level_);
      gl.uniform1f(of.at.u_ratio, ratio);
      four(of.at.u_color, tones, tone("gold"));
      gl.bindVertexArray(arrays.none);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
  };

  // ——— Races and comets ———

  const sight = (time: number, surged: number): Sight => ({ trails, drawn, view, time, surged, phone });

  // ——— The graphics taken away, and given back ———

  const lost = (event: Event) => {
    event.preventDefault();
    told.lost();
  };
  const restored = () =>
    void build().then((built) => {
      if (!built) return;
      layout();
      told.restored();
    });
  element.addEventListener("webglcontextlost", lost);
  element.addEventListener("webglcontextrestored", restored);

  layout();

  return {
    element,
    size: () => ({ width, height }),
    layout,
    draw,
    race(laps: Laps, x: number, y: number, time: number, surged: number) {
      if (view.scale) startRace(laps, sight(time, surged), x, y);
    },
    comet(laps: Laps, k: number, time: number, surged: number, open: boolean, keeps: readonly Box[]) {
      // Where no star will do just now, another is looked for soon.
      if (!view.scale || !startComet(laps, sight(time, surged), k, keeps)) return 3;
      return cometGap(k, phone, open);
    },
    lower() {
      if (level === STEPS.length - 1) return false;
      level++;
      layout();
      return true;
    },
    quality: () => ({ step: level, software }),
    dispose() {
      element.removeEventListener("webglcontextlost", lost);
      element.removeEventListener("webglcontextrestored", restored);
      gl.deleteTexture(grainTexture);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
