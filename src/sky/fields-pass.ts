/**
 * The pass that draws the fields of blue for either sky (fields.ts), on a buffer a sixth of the
 * window each way: they have no edge a finer one would show. By night the lobes are laid over
 * nothing, and the canvas lays the buffer over the styles' ground; by day over the day's ground,
 * reckoned here as the styles write it (sky.css), and the whirl reads the sky behind its clouds
 * from it (day-shaders.ts). At their first moment both are the very shapes of the first paint;
 * from then on noise draws them about as ink in water, and the great wave parts them.
 */
import { lobesOf, type Field, type Lobe, type Shade } from "./fields";
import type { Program } from "./programs";
import { DEEPENS, GROUND } from "./whirl";

/** CSS px of the window to one of the buffer, each way. */
const PER = 6;
/** The most lobes of either sky. */
const MOST = 32;
/** The noise comes over the shapes in so long, s; and draws them about by so much of the
    window's shorter side. */
const SETTLES = 14;
const STIRS = 0.09;
/** How far the wave parts them as it passes, CSS px, and over how wide a front. */
const PARTS = 44;
const FRONT = 130;
/** Behind the open book they are so much fainter. */
const DIMMED = 0.6;
/** The ink that lies over the fields as in water: how strong, and how much of the one shade or
    the other may lie on any place, the fields' own counted, so that none is lighter or darker
    than the design allows. */
const MARBLE = { night: { strong: 0.9, light: 0.19, dark: 0.45 }, day: { strong: 0.9, light: 0.45, dark: 0.55 } };
/** The day's haze: how strong at its thickest, and one turn, s, as the night's. */
const HAZE = 0.24;
const HAZE_TURN = 240;

const number = (v: number) => v.toFixed(4);

export const FIELDS = {
  vertex: `#version 300 es
void main() {
  gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0);
}`,
  fragment: `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_small;          // the buffer
uniform vec4 u_over;           // the pole, and the window, CSS px
uniform vec4 u_lobe[${MOST}];  // the middle and half size of each, CSS px
uniform vec4 u_paint[${MOST}]; // its colour, and how strong at its middle
uniform int u_many;
uniform vec4 u_ink;            // how far drawn about (CSS px), the fields' time, the shorter side
uniform vec2 u_front;          // how far the wave has come from the pole, CSS px; how strong
uniform float u_day, u_scale;  // 1 over the day's ground; CSS px to a unit of the chart
uniform vec3 u_sunlight, u_pale, u_blue, u_deep, u_cobalt, u_body;
uniform vec2 u_thin;           // the haze: how strong, and how far turned
uniform vec3 u_marble;         // the ink: how strong, and the most of its lighter and its darker
uniform vec3 u_lighter, u_darker;
uniform sampler2D u_grain;
out vec4 color;

vec4 noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(u_grain, (i + f + 0.5) / 256.0);
}

// The day's ground: the sunlight round the book, the pale of the eye and the blue round it,
// deepening to cobalt toward the window's edges, and the name's corner as the styles lay it.
vec3 ground(vec2 px) {
  vec2 from = px - u_over.xy;
  float units = length(from) / u_scale;
  vec3 c = mix(u_sunlight, u_pale, clamp((units - ${number(GROUND.sunlight)}) / ${number(GROUND.pale - GROUND.sunlight)}, 0.0, 1.0));
  c = mix(c, u_blue, clamp((units - ${number(GROUND.pale)}) / ${number(GROUND.blue - GROUND.pale)}, 0.0, 1.0));
  vec2 half_ = max(u_over.xy, u_over.zw - u_over.xy);
  float out_ = length(from / half_);
  c = mix(c, u_deep, clamp((out_ - ${number(DEEPENS.from)}) / ${number(DEEPENS.deep - DEEPENS.from)}, 0.0, 1.0));
  c = mix(c, u_cobalt, clamp((out_ - ${number(DEEPENS.deep)}) / ${number(DEEPENS.cobalt - DEEPENS.deep)}, 0.0, 1.0));
  return mix(c, u_deep, 1.0 - clamp((length(px / vec2(352.0, 144.0)) - 0.55) / 0.45, 0.0, 1.0));
}

// Ink in water: noise drawn about by noise, of two sizes, turning round the pole and drifting.
float marble(vec2 from) {
  float a = u_ink.y * 6.28318531 / 420.0;
  vec2 w = vec2(cos(a) * from.x - sin(a) * from.y, sin(a) * from.x + cos(a) * from.y) / u_ink.z;
  float t = u_ink.y;
  vec2 q = vec2(noise(w * 1.6 + vec2(0.021, -0.013) * t).x, noise(w * 1.6 + vec2(7.3, 3.1) - 0.017 * t).y) - 0.5;
  vec2 p = w * 2.1 + q * 1.5;
  float n = 0.68 * noise(p + vec2(-0.03, 0.022) * t).z + 0.32 * noise(p * 2.2 + 0.04 * t + 19.0).w;
  return smoothstep(0.28, 0.72, n) * 2.0 - 1.0;
}

// The thin haze between the day's far clouds, turning as the night's does (shaders.ts).
float hazed(vec2 from) {
  float c = cos(u_thin.y), s = sin(u_thin.y);
  vec2 q = vec2(c * from.x - s * from.y, s * from.x + c * from.y) / u_ink.z;
  float d = 0.55 * noise(q * 3.1 + 5.0).x + 0.3 * noise(q * 6.7 + 31.0).y + 0.15 * noise(q * 14.0 + 57.0).z;
  return smoothstep(0.42, 0.7, d);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_small;
  vec2 px = vec2(uv.x, 1.0 - uv.y) * u_over.zw;
  // Ink in water: two sizes of noise draw every shape about, each drifting its own way.
  vec2 w = px / u_ink.z;
  vec4 broad = noise(w * 2.3 + vec2(u_ink.y * 0.045, -u_ink.y * 0.031));
  vec4 fine = noise(w * 5.1 + vec2(-u_ink.y * 0.07, u_ink.y * 0.052) + 17.0);
  px += u_ink.x * (broad.xy - 0.5 + 0.55 * (fine.zw - 0.5));
  // The wave: what lies before it gives way outward, and flows back behind it.
  if (u_front.y > 0.0) {
    vec2 from = px - u_over.xy;
    float r = max(length(from), 1.0);
    float q = (r - u_front.x) / ${number(FRONT)};
    px -= from / r * (${number(PARTS)} * u_front.y * exp(-q * q));
  }
  vec4 laid = u_day > 0.5 ? vec4(ground(px), 1.0) : vec4(0.0);
  float held = 0.0;  // how much of the lobes lies here
  for (int i = 0; i < ${MOST}; i++) {
    if (i >= u_many) break;
    vec2 d = (px - u_lobe[i].xy) / u_lobe[i].zw;
    float r = length(d);
    if (r >= 1.0) continue;
    // Between the styles' stops, as they have it (fields.ts, FALL).
    float at = r * 5.0;
    float a = at < 1.0 ? mix(1.0, 0.9216, at) : at < 2.0 ? mix(0.9216, 0.7056, at - 1.0)
      : at < 3.0 ? mix(0.7056, 0.4096, at - 2.0) : at < 4.0 ? mix(0.4096, 0.1296, at - 3.0) : mix(0.1296, 0.0, at - 4.0);
    a *= u_paint[i].w;
    held += a * (1.0 - held);
    laid = vec4(u_paint[i].rgb * a, a) + laid * (1.0 - a);
  }
  // The ink, clear of the light round the book.
  if (u_marble.x > 0.0) {
    vec2 from = px - u_over.xy;
    float clear_ = u_day > 0.5
      ? smoothstep(${number(GROUND.pale)}, ${number(GROUND.blue)}, length(from) / u_scale)
      : smoothstep(0.25, 0.6, length(from) / u_ink.z);
    float n = marble(from) * u_marble.x * clear_;
    float a = abs(n) * max(0.0, (n > 0.0 ? u_marble.y : u_marble.z) - held);
    laid = vec4((n > 0.0 ? u_lighter : u_darker) * a, a) + laid * (1.0 - a);
  }
  if (u_day > 0.5) laid.rgb = mix(laid.rgb, u_body, u_thin.x * hazed(px - u_over.xy));
  // A grain of chance, so that no step between tones is left in so faint a picture.
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = laid + (dither - 0.5) / 255.0 * step(0.001, laid.a);
}`,
};

export type FieldsFrame = {
  /** The fields' own time, s (sky.ts). */
  time: number;
  /** 0 before the closed book to 1 behind the open one. */
  dim: number;
  /** How far the great wave has come from the pole, CSS px, and how strong: 0, none. */
  front: number;
  strength: number;
};

export type Place = { poleX: number; poleY: number; width: number; height: number };

/** The buffer the fields of one sky are drawn on, at texture unit `unit`, and its drawing. */
export function fieldsBuffer(gl: WebGL2RenderingContext, unit: number, grain: number) {
  const texture = gl.createTexture();
  const frame = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  const none = gl.createVertexArray();
  const size = { width: 0, height: 0 };
  const lobes: Lobe[] = [];
  const at = new Float32Array(MOST * 4);
  const paint = new Float32Array(MOST * 4);
  const view = { width: 0, height: 0, poleX: 0, poleY: 0 };

  return {
    /** Draws them as they are now. `paints` holds each shade's colour, four numbers to each;
        `sky` sets what the day's ground is made of, and is left out by night. */
    draw(
      of: Program,
      place: Place,
      frame_: FieldsFrame,
      fields: readonly Field[],
      paints: Record<Shade, readonly number[] | Float32Array>,
      sky?: () => void,
    ) {
      const across = Math.max(1, Math.ceil(place.width / PER));
      const down = Math.max(1, Math.ceil(place.height / PER));
      if (across !== size.width || down !== size.height) {
        size.width = across;
        size.height = down;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, across, down, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.activeTexture(gl.TEXTURE0);
      }
      view.width = place.width;
      view.height = place.height;
      view.poleX = place.poleX;
      view.poleY = place.poleY;
      lobesOf(fields, view, frame_.time, lobes);
      const many = Math.min(MOST, lobes.length);
      const faint = 1 - DIMMED * frame_.dim;
      for (let i = 0; i < many; i++) {
        const lobe = lobes[i];
        const colour = paints[lobe.shade];
        at[i * 4] = lobe.x;
        at[i * 4 + 1] = lobe.y;
        at[i * 4 + 2] = lobe.rx;
        at[i * 4 + 3] = lobe.ry;
        paint[i * 4] = colour[0];
        paint[i * 4 + 1] = colour[1];
        paint[i * 4 + 2] = colour[2];
        paint[i * 4 + 3] = lobe.strength * faint;
      }
      const settled = Math.min(1, frame_.time / SETTLES);
      const grown = settled * settled * (3 - 2 * settled);
      const short = Math.min(place.width, place.height);

      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, across, down);
      gl.disable(gl.BLEND);
      gl.useProgram(of.program);
      gl.uniform2f(of.at.u_small, across, down);
      gl.uniform4f(of.at.u_over, place.poleX, place.poleY, place.width, place.height);
      gl.uniform4fv(of.at.u_lobe, at);
      gl.uniform4fv(of.at.u_paint, paint);
      gl.uniform1i(of.at.u_many, many);
      gl.uniform4f(of.at.u_ink, STIRS * short * grown, frame_.time, short, 0);
      const ink = sky ? MARBLE.day : MARBLE.night;
      gl.uniform3f(of.at.u_marble, ink.strong * faint * grown, ink.light, ink.dark);
      gl.uniform3f(of.at.u_lighter, paints.light[0], paints.light[1], paints.light[2]);
      gl.uniform3f(of.at.u_darker, paints.dark[0], paints.dark[1], paints.dark[2]);
      gl.uniform2f(of.at.u_front, frame_.front, frame_.strength);
      gl.uniform1i(of.at.u_grain, grain);
      gl.uniform1f(of.at.u_day, sky ? 1 : 0);
      // It comes with the drawing about of the fields: at its first moment the sky is as the
      // first paint lays it.
      gl.uniform2f(of.at.u_thin, HAZE * faint * grown, (-2 * Math.PI * frame_.time) / HAZE_TURN);
      sky?.();
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
      gl.deleteVertexArray(none);
    },
  };
}
