/**
 * The canvas the living sky is drawn on (WebGL 2, no library): the night's stars here, the day's
 * sky in day.ts, and both only while the sun rises or sets. Its stars are those of the first
 * paint, from the same list (trails.ts); its place it takes from where that drawing lies; and
 * its colours from the styles. One frame is drawn from what it is told (sky.ts) and nothing
 * else, so that the same moment can be drawn again. Fetched after the first paint.
 */
import { COARSE, drawnAt, GRAINS as GOLD_GRAINS, LOOK, lookAura, seenAt } from "./aura-shader";
import { CHART_BOX } from "./chart-box";
import { makeDay, type Day } from "./day";
import { WAKE } from "./hand";
import { inksOf } from "./inks";
import { COMET, cometGap, drawnIn, gatherOf, SPARK_LIFE, startComet, startRace, type Laps, type Sight } from "./laps";
import { headAngle } from "./motion";
import { RING_LASTS, RING_STRENGTH, WAVE_CROSSES } from "./sun";
import { DUST as GRAIN_OF_DUST, dust, grain, LAP, packLaps, packStars, STAR } from "./pack";
import { COMETS, DUST, FLASH, HAZE, HEADS, LAY, SEGMENTS, SHED, SPARKS, TRAILS } from "./shaders";
import { pause, programs, type Program } from "./programs";
import { byProcessor, DAY, dayAfter, LIGHT, NIGHT, nightAfter } from "./quality";
import type { Frame, SkyCanvas, Told } from "./sky";
import { SHIFT, type Box } from "./time";
import { farAway, isPhone, makeTrails, PHONE_LIFT, shownTrails, starsFor, type View } from "./trails";
import { BOOK } from "./whirl";

/** The most pixels the canvas is drawn at, for its memory's sake: a laptop, and a touch screen. */
const MOST = { fine: 2.9e6, touch: 1.7e6 };
/** Grains of dust for each number of stars a screen draws (trails.ts). */
const GRAINS: Record<number, number> = { 900: 12000, 500: 7000, 350: 4000 };
/** The stars cut with a cross on a phone, and elsewhere. */
const CROSSES = { phone: 6, wide: 12 };
const GRAIN = 256;
/** How long the light over all the stars takes to the window's corner, s. */
/** How much of the sky is left behind the open book. */
const BEHIND = 1 / 2;
/** After a step, the haze of the new buffer takes over from the one before in this time, ms. */
const FADES = 1000;
/** The texture unit of the buffer that fades out: the night has 0 and 1, the day 2 to 7. */
const BEFORE = 12;
/** A screen narrower than this each way is a phone's: it takes the day's pictures at half
    size. */
const PHONE = 600;

/** A buffer the haze is drawn on. */
type Buffer = { frame: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number };

const SOURCES = { trails: TRAILS, heads: HEADS, dust: DUST, shed: SHED, flash: FLASH, haze: HAZE, lay: LAY };
type Name = keyof typeof SOURCES;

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

  const chartOf = () => host.querySelector<SVGSVGElement>(".sky-depth > svg");
  if (!chartOf()) return null;
  const trails = makeTrails();
  await pause();

  // ——— The graphics ———

  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const grains = grain(GRAIN);
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = byProcessor(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  /** The steps the two skies stand at: a step is tried on the sky that is asked for. */
  let nightStep = 0;
  let dayStep: number = software ? DAY.length - 1 : 0;
  const look = () => (software ? LIGHT : NIGHT[nightStep]);
  /** Puts back the step last taken. */
  let putBack = () => {};
  let made: Record<Name, Program>;
  let arrays: { stars: WebGLVertexArrayObject; dust: WebGLVertexArrayObject; none: WebGLVertexArrayObject };
  let buffers: { stars: WebGLBuffer; laps: WebGLBuffer; dust: WebGLBuffer };
  let grainTexture: WebGLTexture;
  // The haze's buffer, and the one of the step before, which fades out from `faded` on.
  let small: Buffer;
  let before: Buffer;
  let faded = -Infinity;
  let stepping = false;

  // The stars this window draws, and their laps as they were last written.
  let drawn: number[] = [];
  let lapData = new Float32Array(0);
  let lapVersion = -1;
  let grainsMade = 0;
  let grainsFar = 0;
  // The day's own sky, made when it is first wanted; null too where it will not be made, and
  // then the picture of the clouds stands in its place.
  let day: Day | null = null;
  let without = false;
  let making: Promise<void> | null = null;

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

  const size = (buffer: Buffer, across: number, down: number) => {
    buffer.width = across;
    buffer.height = down;
    gl.bindTexture(gl.TEXTURE_2D, buffer.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, across, down, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, buffer.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const build = async () => {
    const compiled = await programs(gl, SOURCES);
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
    const buffer = () => ({ frame: gl.createFramebuffer(), texture: texture(gl.CLAMP_TO_EDGE), width: 0, height: 0 });
    small = buffer();
    before = buffer();
    size(before, 1, 1);
    faded = -Infinity;
    gl.useProgram(made.haze.program);
    gl.uniform1i(made.haze.at.u_grain, 1);
    gl.useProgram(made.lay.program);
    gl.uniform1i(made.lay.at.u_was, BEFORE);
    return true;
  };
  if (!(await build())) return null;

  // ——— The colours ———

  const styles = inksOf(host);
  const inks = new Float32Array(16);
  /** The light under the hand, the gold of the wave, the dust and its glint, the haze at its
      thinnest, middling, and thickest, the light behind the book, and the aura from its edge to
      its ends. */
  const TONES = [
    "lit", "gold", "dust", "glint", "haze-low", "haze", "haze-high", "light", "aura", "aura-pale", "aura-far",
  ] as const;
  const tones = new Float32Array(TONES.length * 4);
  const tone = (name: (typeof TONES)[number]) => TONES.indexOf(name) * 4;
  /** The styles ask for the day. */
  let light = false;
  /** How long the light behind the book takes to breathe once, s. */
  let breath = 0;
  /** The look of the aura in this frame (aura-shader.ts), and what of it was last painted. */
  const aura = new Float32Array(8);
  const painted = new Float32Array(3);

  // ——— The place ———

  let width = 0;
  let height = 0;
  let ratio = 1;
  /** The most pixels to a CSS px this screen gives the canvas. */
  let most = 1;
  let view: View = { x: 0, y: 0, scale: 0, width: 0, height: 0 };
  let phone = false;
  let stale = true;
  let count = 0;

  const colours = () => {
    light = document.documentElement.dataset.theme === "light";
    styles.reading(() => {
      ["blue", "white", "yellow", "orange"].forEach((name, at) => styles.read(`--sky-star-${name}`, inks, at * 4));
      TONES.forEach((name, at) => styles.read(`--sky-${name}`, tones, at * 4));
      breath = parseFloat(styles.value("--duration-sky-breath"));
    });
  };

  /** Which stars and how much dust a window of this size draws. */
  const stars = () => {
    const far = farAway(view);
    const number = starsFor(width, height, !fine);
    phone = isPhone(number);
    const list = shownTrails(trails, far, Math.min(number, look().stars));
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
      // And after the dust, places that hold none: the aura's grains of gold.
      gl.bufferData(gl.ARRAY_BUFFER, (grainsFor + GOLD_GRAINS) * GRAIN_OF_DUST * 4, gl.STATIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dust(grainsFor, reach));
    }
  };

  const layout = () => {
    colours();
    const from = host.getBoundingClientRect();
    const chart = chartOf()!.getBoundingClientRect();
    width = from.width;
    height = from.height;
    const area = Math.max(1, width * height);
    most = Math.min(devicePixelRatio || 1, Math.sqrt((fine ? MOST.fine : MOST.touch) / area));
    ratio = Math.min(most, light ? DAY[dayStep].ratio : look().ratio);
    const across = Math.max(1, Math.round(width * ratio));
    const down = Math.max(1, Math.round(height * ratio));
    if (element.width !== across) element.width = across;
    if (element.height !== down) element.height = down;
    const scale = chart.width / CHART_BOX.width;
    view = { x: chart.left - from.left - CHART_BOX.left * scale, y: chart.top - from.top - CHART_BOX.top * scale, scale, width, height };
    if (scale) stars();

    const per = look().small || 8;
    const smallAcross = Math.ceil(across / per);
    const smallDown = Math.ceil(down / per);
    if (small.width !== smallAcross || small.height !== smallDown) {
      // A step's new buffer takes over from the old one gently; a new window has it at once.
      if (stepping) [small, before] = [before, small];
      faded = stepping ? performance.now() : -Infinity;
      size(small, smallAcross, smallDown);
    }
    stale = true;
    // Where the processor draws, the styles turn a picture of the clouds instead.
    host.toggleAttribute("data-clouds", without || !DAY[dayStep].sharp);
    day?.layout(placed());
    if (light) void wantDay();
  };

  const placed = () => ({ view, ratio, across: element.width, down: element.height, level: dayStep });
  /** Makes the day's sky, once. */
  const wantDay = () => {
    // Only the processor's sky never goes back to what it starts without.
    const small = Math.min(screen.width, screen.height) < PHONE;
    making ??= makeDay(gl, styles.one, small, software ? DAY.length - 1 : 0).then((made) => {
      day = made;
      without = !made;
      if (without) host.toggleAttribute("data-clouds", true);
      day?.layout(placed());
    });
    return making;
  };
  // ——— One frame ———

  // Written over every frame, so that a frame makes nothing new.
  const shifts = new Float32Array(6);
  const wakeAt = new Float32Array(WAKE * 4);
  const pushAt = new Float32Array(WAKE * 4);
  const hushAt = new Float32Array(16);
  const scaled = new Float32Array(tones.length);
  const softShifts = new Float32Array(6);
  const cometAt = new Float32Array(COMETS * 4);
  const runAt = new Float32Array(COMETS * 4);
  const book = new Float32Array(4);

  const four = (at: WebGLUniformLocation | null, list: Float32Array, from: number) =>
    gl.uniform4f(at, list[from], list[from + 1], list[from + 2], list[from + 3]);

  /** From the pole to the window's farthest corner, CSS px. */
  const farthest = () => Math.hypot(Math.max(view.x, width - view.x), Math.max(view.y, height - view.y));
  const waveAt = new Float32Array(4);
  /** The light over all the sky in this frame: seconds since it set out, how far it goes from
      the book's edge and how long that takes, and how strong it is (shaders.ts). */
  const wave = (frame: Frame) => {
    waveAt[0] = frame.wave;
    // Measured as the front runs: round the book's outline, so taller than wide (shaders.ts).
    const corner = Math.hypot(Math.max(view.x, width - view.x), (Math.max(view.y, height - view.y) * BOOK.half) / BOOK.tall);
    waveAt[1] = (corner - BOOK.half * view.scale + 240) * ratio;
    waveAt[2] = frame.small ? RING_LASTS : WAVE_CROSSES;
    waveAt[3] = frame.small ? RING_STRENGTH : 1;
    return waveAt;
  };

  const gatherAt = new Float32Array(COMETS * 4);
  /** Where the comets that gather stand, and how strongly each draws the dust in. */
  const gathering = (frame: Frame) => {
    gatherAt.fill(0);
    let many = 0;
    for (const lap of frame.laps.list) {
      if (lap.kind !== COMET || many === COMETS) continue;
      const star = trails[lap.star];
      const pull = drawnIn(lap, gatherOf(star.seed), frame.time);
      if (pull <= 0) continue;
      const angle = headAngle(star, frame.time, frame.surged, lap);
      const r = star.r * view.scale * ratio;
      gatherAt[many * 4] = view.x * ratio + shifts[star.depth * 2] + r * Math.cos(angle);
      gatherAt[many * 4 + 1] = view.y * ratio + shifts[star.depth * 2 + 1] + r * Math.sin(angle);
      gatherAt[many * 4 + 2] = pull;
      many++;
    }
    return gatherAt;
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
    gl.uniform1f(of.at.u_sun, frame.day);
    gl.uniform1f(of.at.u_far, farthest() * ratio);
    gl.uniform1f(of.at.u_lift, phone ? PHONE_LIFT : 1);
    gl.uniform4fv(of.at.u_ink, inks);
    four(of.at.u_lit, tones, tone("lit"));
    four(of.at.u_gold, tones, tone("gold"));
    gl.uniform4fv(of.at.u_book, book);
    gl.uniform4fv(of.at.u_wave, wave(frame));
    gl.uniform4fv(of.at.u_hush, hushAt);
    gl.uniform4fv(of.at.u_wake, wakeAt);
    gl.uniform1fv(of.at.u_glow, frame.hand.glow);
    gl.uniform1f(of.at.u_reach, frame.hand.reach * ratio);
    gl.uniform1f(of.at.u_awake, awake);
    gl.uniform4fv(of.at.u_pass, frame.laps.lights);
  };

  const haze = (frame: Frame, pushed: number) => {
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
    place(of);
    lit(of);
    // Fewer and coarser on a phone.
    gl.uniform3f(of.at.u_flow, aura[LOOK.time], aura[LOOK.lift], phone ? COARSE : 1);
    gl.uniform4fv(of.at.u_push, pushAt);
    gl.uniform1f(of.at.u_reach, frame.hand.reach * ratio);
    gl.uniform1f(of.at.u_awake, pushed);
    gl.bindVertexArray(arrays.none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** The book's middle and height, canvas px: the aura's measure. */
  const place = (of: Program) => gl.uniform3f(of.at.u_place, view.x * ratio, view.y * ratio, 1000 * view.scale * ratio);
  /** The aura's look in this frame. */
  const lit = (of: Program) => gl.uniform4f(of.at.u_look, aura[LOOK.reach], aura[LOOK.floor], aura[LOOK.bright], aura[LOOK.crown]);

  /** The sparks of the comets that are running. */
  const shed = (frame: Frame, level_: number) => {
    let running = 0;
    cometAt.fill(0);
    runAt.fill(0);
    for (const lap of frame.laps.list) {
      if (lap.kind !== COMET || running === COMETS || frame.time >= lap.start + lap.length + SPARK_LIFE) continue;
      const star = trails[lap.star];
      const surge = (((25 + 45 * ((star.seed * 7.31) % 1)) * Math.PI) / 180) * frame.surged;
      cometAt.set([star.r * view.scale * ratio, star.head + surge, star.pace, star.depth], running * 4);
      runAt.set([lap.start, lap.length, lap.until, lap.tail], running * 4);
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
    gl.uniform1f(of.at.u_level, level_ * (1 - frame.day));
    gl.uniform4fv(of.at.u_comet, cometAt);
    gl.uniform4fv(of.at.u_run, runAt);
    four(of.at.u_color, tones, tone("gold"));
    four(of.at.u_tone, tones, tone("dust"));
    gl.bindVertexArray(arrays.none);
    gl.drawArrays(gl.POINTS, 0, running * SPARKS);
  };

  const draw = (frame: Frame) => {
    if (gl.isContextLost() || !view.scale) return;
    lookAura(aura, frame.aura, frame.mist, frame.woken, frame.stretch);
    for (let depth = 0; depth < 3; depth++) {
      // No depth parts from another behind the open book.
      softShifts[depth * 2] = -frame.x * SHIFT[depth] * (1 - frame.dim);
      softShifts[depth * 2 + 1] = -frame.y * SHIFT[depth] * (1 - frame.dim);
    }
    gl.viewport(0, 0, element.width, element.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (frame.day > 0) {
      if (!day) void wantDay();
      day?.sky(frame);
    }
    if (frame.day < 1) night(frame);
    if (frame.day > 0) day?.life(frame);
  };

  const night = (frame: Frame) => {
    const level_ = 1 - (1 - BEHIND) * frame.dim;
    for (let depth = 0; depth < 6; depth++) shifts[depth] = softShifts[depth] * ratio;
    let awake = 0;
    for (let at = 0; at < WAKE * 4; at++) wakeAt[at] = frame.hand.wake[at] * ratio;
    for (let at = 0; at < WAKE; at++) if (frame.hand.glow[at] > 0) awake = 1;
    let pushed = 0;
    for (let at = 0; at < WAKE * 4; at++) pushAt[at] = frame.hand.dust[at] * ratio;
    for (let at = 0; at < WAKE; at++) if (frame.hand.dust[at * 4 + 2] || frame.hand.dust[at * 4 + 3]) pushed = 1;
    for (let at = 0; at < 16; at++) hushAt[at] = frame.hush[at] * ratio;
    book[0] = view.x * ratio + shifts[2];
    book[1] = view.y * ratio + shifts[3];
    book[2] = BOOK.half * view.scale * ratio;
    book[3] = BOOK.tall * view.scale * ratio;

    if (frame.laps.version !== lapVersion) {
      lapVersion = frame.laps.version;
      packLaps(frame.laps.list, drawn, lapData);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.laps);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lapData);
    }

    // The haze is drawn every other frame or less often, and not at all while the book moves; the
    // processor's sky is without it. A sky that stands draws it anew for another aura.
    const { small: per, every, dust: share } = look();
    const hazy = per > 0;
    const another =
      frame.calm && (painted[0] !== aura[LOOK.reach] || painted[1] !== aura[LOOK.bright] || painted[2] !== aura[LOOK.lift]);
    if (hazy && (stale || (!frame.busy && (count++ % every === 0 || another)))) {
      stale = false;
      painted[0] = aura[LOOK.reach];
      painted[1] = aura[LOOK.bright];
      painted[2] = aura[LOOK.lift];
      haze(frame, pushed);
    }

    gl.viewport(0, 0, element.width, element.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (hazy) {
      const veil = level_ * Math.min(1, frame.woken * 1.5) * (1 - frame.day);
      for (let at = 0; at < tones.length; at++) scaled[at] = tones[at] * veil;
      gl.useProgram(made.lay.program);
      gl.activeTexture(gl.TEXTURE0 + BEFORE);
      gl.bindTexture(gl.TEXTURE_2D, before.texture);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, small.texture);
      gl.uniform1f(made.lay.at.u_new, Math.min(1, (performance.now() - faded) / FADES));
      gl.uniform2f(made.lay.at.u_res, element.width, element.height);
      four(made.lay.at.u_low, scaled, tone("haze-low"));
      four(made.lay.at.u_mid, scaled, tone("haze"));
      four(made.lay.at.u_high, scaled, tone("haze-high"));
      // The light behind the book breathes: the styles' share of it stands, and a tenth more
      // comes and goes here.
      const lightness = (0.05 + 0.05 * Math.cos((2 * Math.PI * frame.time) / breath)) * (1 - frame.dim) * (1 - frame.day);
      four(made.lay.at.u_light, tones, tone("light"));
      const reach = Math.max(view.x, width - view.x, view.y, height - view.y);
      gl.uniform4f(made.lay.at.u_at, view.x * ratio, element.height - view.y * ratio, reach * ratio, lightness);
      place(made.lay);
      lit(made.lay);
      gl.uniform1f(made.lay.at.u_ratio, ratio);
      gl.uniform4fv(made.lay.at.u_hush, hushAt);
      gl.uniform4fv(made.lay.at.u_book, book);
      gl.uniform4fv(made.lay.at.u_wave, wave(frame));
      gl.uniform1f(made.lay.at.u_night, level_ * (1 - frame.day));
      four(made.lay.at.u_gold, tones, tone("gold"));
      gl.uniform2f(made.lay.at.u_gone, drawnAt(frame.dim), aura[LOOK.breath]);
      gl.uniform1f(made.lay.at.u_shown, aura[LOOK.bright] > 0 ? seenAt(frame.dim) * (1 - frame.day) : 0);
      four(made.lay.at.u_warm, tones, tone("aura"));
      four(made.lay.at.u_pale, tones, tone("aura-pale"));
      four(made.lay.at.u_cool, tones, tone("aura-far"));
      gl.bindVertexArray(arrays.none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Light is added to light, and never burns past white.
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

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
    gl.uniform1f(speck.at.u_sun, frame.day);
    gl.uniform1f(speck.at.u_far, farthest() * ratio);
    gl.uniform4fv(speck.at.u_book, book);
    gl.uniform4fv(speck.at.u_wave, wave(frame));
    gl.uniform4fv(speck.at.u_gather, gathering(frame));
    gl.uniform4fv(speck.at.u_hush, hushAt);
    gl.uniform4fv(speck.at.u_push, pushAt);
    gl.uniform1f(speck.at.u_reach, frame.hand.reach * ratio);
    gl.uniform1f(speck.at.u_awake, pushed);
    four(speck.at.u_tone, tones, tone("dust"));
    four(speck.at.u_glint, tones, tone("glint"));
    four(speck.at.u_gold, tones, tone("gold"));
    four(speck.at.u_warm, tones, tone("aura"));
    place(speck);
    lit(speck);
    // The processor's sky draws no aura, and so none of its grains.
    const golden = hazy ? aura[LOOK.grains] * seenAt(frame.dim) * (1 - frame.day) : 0;
    gl.uniform1f(speck.at.u_grains, golden);
    gl.uniform1f(speck.at.u_rise, aura[LOOK.lift]);
    gl.bindVertexArray(arrays.dust);
    gl.drawArrays(gl.POINTS, 0, Math.round(grainsMade * share) + (golden > 0 ? GOLD_GRAINS : 0));

    gl.bindVertexArray(arrays.stars);
    moving(made.trails, frame, awake, level_);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 2), drawn.length);
    shed(frame, level_);
    gl.bindVertexArray(arrays.stars);
    moving(made.heads, frame, awake, level_);
    gl.uniform1f(made.heads.at.u_twinkle, 0.3 * frame.woken);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drawn.length);

    for (let at = 0; at < 2; at++) {
      const strength = frame.flash[at * 3 + 2] * (1 - frame.day);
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

  // ——— Steps ———

  /** Lays the canvas out for the step now taken, the haze fading over to it. */
  const stepped = () => {
    stepping = true;
    layout();
    stepping = false;
  };
  const lower = () => {
    // The processor's sky is a sky of its own, with no steps.
    if (software) return false;
    const [fromNight, fromDay] = [nightStep, dayStep];
    if (light) {
      const next = dayAfter(dayStep, most);
      if (next < 0) return false;
      dayStep = next;
    } else {
      const next = nightAfter(nightStep, most);
      if (next < 0) return false;
      nightStep = next;
    }
    putBack = () => {
      nightStep = fromNight;
      dayStep = fromDay;
    };
    stepped();
    return true;
  };
  const raise = () => {
    putBack();
    putBack = () => {};
    stepped();
  };

  // ——— The graphics taken away, and given back ———

  const lost = (event: Event) => {
    event.preventDefault();
    told.lost();
  };
  const restored = () =>
    void build().then((built) => {
      if (!built) return;
      day = null;
      making = null;
      layout();
      told.restored();
    });
  element.addEventListener("webglcontextlost", lost);
  element.addEventListener("webglcontextrestored", restored);

  layout();
  // Where the page opens by day, its sky is made before the first frame of it.
  if (light) await wantDay();

  return {
    element,
    size: () => ({ width, height }),
    layout,
    draw,
    ready: () => !light || without || day !== null,
    fading: () => performance.now() - faded < FADES || (light && (day?.fading() ?? false)),
    race(laps: Laps, x: number, y: number, time: number, surged: number) {
      if (view.scale) startRace(laps, sight(time, surged), x, y);
    },
    comet(laps: Laps, k: number, time: number, surged: number, open: boolean, keeps: readonly Box[]) {
      // Where no star will do just now, another is looked for soon.
      if (!view.scale || !startComet(laps, sight(time, surged), k, keeps)) return 3;
      return cometGap(k, phone, open);
    },
    lower,
    raise,
    quality: () => ({ step: light ? dayStep : nightStep, software }),
    dispose() {
      element.removeEventListener("webglcontextlost", lost);
      element.removeEventListener("webglcontextrestored", restored);
      gl.deleteTexture(grainTexture);
      day?.dispose();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
