/**
 * The room's card (DESIGN.md, Effects: Paper material, Soft shadows + ambient occlusion,
 * Lit from behind). One material serves every sheet: each vertex carries its paint by day
 * and by night and how much lamplight comes through, so that the whole room is one shader.
 */
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Node,
  type Texture,
  type UniformNode,
} from "three/webgpu";
import { attribute, float, mix, neutralToneMapping, normalMap, normalWorld, output, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import { seeded } from "./path";

export type Night = UniformNode<"float", number>;

/** The grain's mean: a sheet shows its own paint where the grain is average. */
const MEAN = 0.86;

/** The pulp of card: broad unevenness and short fibres, paler and darker, tiling unseen. */
export function grainTexture(size = 256) {
  const random = seeded(17);
  const light = new Float32Array(size * size).fill(MEAN);
  const cells = 8;
  const lattice = Array.from({ length: cells * cells }, random);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const at = (a: number, b: number) => lattice[(b % cells) * cells + (a % cells)];
      const [a, b] = [smooth(u - i), smooth(v - j)];
      const cloud =
        at(i, j) * (1 - a) * (1 - b) + at(i + 1, j) * a * (1 - b) + at(i, j + 1) * (1 - a) * b + at(i + 1, j + 1) * a * b;
      light[y * size + x] += (cloud - 0.5) * 0.09 + (random() - 0.5) * 0.085;
    }
  }
  for (let fibre = 0; fibre < 900; fibre++) {
    let x = random() * size;
    let y = random() * size;
    let angle = random() * Math.PI * 2;
    const tone = random() < 0.6 ? 0.11 : -0.13;
    for (let step = 3 + random() * 9; step > 0; step--) {
      angle += (random() - 0.5) * 0.5;
      x = (x + Math.cos(angle) + size) % size;
      y = (y + Math.sin(angle) + size) % size;
      light[Math.floor(y) * size + Math.floor(x)] += tone;
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < light.length; i++) {
    const value = Math.round(Math.min(1, Math.max(0, light[i])) * 255);
    data.set([value, value, value, 255], i * 4);
  }
  const made = new DataTexture(data, size, size);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.anisotropy = 8;
  made.colorSpace = NoColorSpace;
  made.needsUpdate = true;
  return made;
}

const mapped = () => vec4(neutralToneMapping(output.rgb, float(1)) as unknown as Node<"vec3">, output.a);

/** How much of the lamp that comes on at `order` is lit at this point of the nightfall. */
const lampOn = (order: Node<"float">, night: Night) =>
  smoothstep(order.mul(0.55), order.mul(0.55).add(0.45), night);

export function cardMaterial({
  grain,
  normals,
  night,
  lamplight,
}: {
  grain: Texture;
  normals: Texture;
  night: Night;
  lamplight: Color;
}) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  // Tiles by the sheet's own measure, so that fibres are as fine on a big sheet as a small.
  const where = uv().mul(0.72);
  const paint = mix(attribute<"vec3">("dayPaint", "vec3"), attribute<"vec3">("nightPaint", "vec3"), night);
  const albedo = paint.mul(texture(grain, where).r.div(MEAN));
  material.colorNode = albedo;
  material.normalNode = normalMap(texture(normals, where), vec2(0.16));
  // The pulp is glossier in places than in others.
  material.roughnessNode = texture(grain, where.mul(0.37)).r.mul(0.5).add(0.49).clamp(0.85, 0.95);
  const glow = attribute<"vec2">("glow", "vec2");
  // Thin card lets the lamp through tinted by its paint, unevenly where the pulp is thick.
  material.emissiveNode = mix(vec3(lamplight.r, lamplight.g, lamplight.b), albedo, 0.3)
    .mul(glow.x)
    .mul(lampOn(glow.y, night))
    .mul(float(1.9).sub(texture(grain, where.mul(0.21)).r));
  material.outputNode = mapped();
  material.side = DoubleSide;
  material.shadowSide = DoubleSide;
  return material;
}

/** Baked shade, a box, a round, and a band side by side (cells.ts says which is where). */
export function shadeTexture() {
  const size = 128;
  const canvas = new OffscreenCanvas(size * 3, size);
  const context = canvas.getContext("2d")!;
  // Only the shadow of a rectangle drawn out of sight lands on the picture.
  context.save();
  context.beginPath();
  context.rect(0, 0, size, size);
  context.clip();
  context.shadowColor = "black";
  context.shadowBlur = size * 0.2;
  context.shadowOffsetX = size * 4;
  context.fillRect(size * 0.16 - size * 4, size * 0.16, size * 0.68, size * 0.68);
  context.restore();
  const round = context.createRadialGradient(size * 1.5, size / 2, 0, size * 1.5, size / 2, size / 2);
  round.addColorStop(0, "rgb(0 0 0 / 1)");
  round.addColorStop(0.45, "rgb(0 0 0 / 0.62)");
  round.addColorStop(1, "rgb(0 0 0 / 0)");
  context.fillStyle = round;
  context.fillRect(size, 0, size, size);
  const band = context.createLinearGradient(0, 0, 0, size);
  band.addColorStop(0, "rgb(0 0 0 / 1)");
  band.addColorStop(0.3, "rgb(0 0 0 / 0.46)");
  band.addColorStop(1, "rgb(0 0 0 / 0)");
  context.fillStyle = band;
  context.fillRect(size * 2, 0, size, size);
  return new CanvasTexture(canvas);
}

/** Baked occlusion: a soft dark laid on what lies under. Each mesh says how strong. */
export function shadeMaterial(map: Texture, cast: Color) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const strength = uniform(1).onObjectUpdate(({ object }) => object!.userData.strength as number);
  material.colorNode = vec3(cast.r, cast.g, cast.b);
  material.opacityNode = texture(map, uv()).a.mul(strength);
  material.side = DoubleSide;
  return material;
}

/** The soft halo round a lamp: a sprite of light, and no bloom. */
export function haloTexture() {
  const size = 128;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d")!;
  const halo = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  halo.addColorStop(0, "rgb(255 255 255 / 0.9)");
  halo.addColorStop(0.35, "rgb(255 255 255 / 0.34)");
  halo.addColorStop(1, "rgb(255 255 255 / 0)");
  context.fillStyle = halo;
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

export function haloMaterial(map: Texture, colour: Color, night: Night) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const strength = uniform(1).onObjectUpdate(({ object }) => object!.userData.strength as number);
  material.colorNode = vec3(colour.r, colour.g, colour.b);
  material.opacityNode = texture(map, uv()).a.mul(lampOn(float(0), night)).mul(strength);
  return material;
}

/**
 * A layer of the first paint's sheet: its picture, pixel for pixel while `light` is 0, then
 * shaded by the way it faces as the room's light comes on it.
 */
export function pictureMaterial(day: Texture, dusk: Texture, night: Night, light: Night) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const byDay = texture(day, uv());
  const byNight = texture(dusk, uv());
  const picture = mix(byDay, byNight, night);
  const facing = normalWorld.dot(vec3(-0.45, 0.62, 0.64)).abs().mul(0.46).add(0.66).min(1.04);
  material.colorNode = picture.rgb.mul(mix(float(1), facing, light));
  material.opacityNode = picture.a;
  return { material, byDay, byNight };
}

export const pictureSettings = (map: Texture) => {
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 8;
  return map;
};
