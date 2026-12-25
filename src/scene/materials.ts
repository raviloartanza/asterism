/** The materials of the open book (DESIGN.md, Effects): its pages, and what is round them. */
import { FrontSide, MeshStandardNodeMaterial, Vector2, type Color, type Node, type Side, type Texture } from "three/webgpu";
import { attribute, float, mix, neutralToneMapping, normalMap, output, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";

/**
 * Card, cloth, and thread under the key light. Tone mapped here, for each material, and not
 * by the renderer: a page has to reach the screen in its very own colours.
 */
export function card({
  colour,
  map,
  normals,
  relief = 0.45,
  roughness = 0.92,
  opacity,
}: {
  colour?: Color;
  map?: Texture;
  normals?: Texture;
  relief?: number;
  roughness?: number;
  /** For a sheet that fades: how much of it shows. */
  opacity?: Node<"float">;
}) {
  const material = new MeshStandardNodeMaterial({ roughness, metalness: 0 });
  if (colour) material.color = colour;
  if (map) material.map = map;
  if (normals) {
    material.normalMap = normals;
    material.normalScale = new Vector2(relief, relief);
  }
  const mapped = neutralToneMapping(output.rgb, float(1)) as unknown as Node<"vec3">;
  material.outputNode = vec4(mapped, opacity ?? 1);
  if (opacity) material.transparent = true;
  return material;
}

/**
 * What the room's light and its environment add to a page lying flat, taken out again, so
 * that a lit page is as bright and as warm as its picture and the hand-over changes only its
 * grain. Measured in linear light; measure it again if the lights in engine.ts change.
 */
const LYING_FLAT = [0.848, 0.875, 0.925] as const;

/** 1 while a page shows its exact colours, 0 while the room's light is on it. */
export const exactness = () => uniform(1);

/**
 * The material of a page: lit as card, going over to the exact colours of its picture, so
 * that a flat page can take its place without the eye seeing the change.
 */
export function paperPage({
  picture,
  normals,
  exact,
  face,
}: {
  picture: Texture;
  normals: Texture;
  exact: ReturnType<typeof exactness>;
  /** A resting page, or a side of the sheet. */
  face: "flat" | "front" | "back";
}) {
  // The back of the sheet is read from behind: its picture runs the other way.
  const where = face === "back" ? vec2(float(1).sub(uv().x), uv().y) : uv();
  const sample = texture(picture, where);
  return { material: paper(sample.rgb, where, { normals, exact, face }), sample };
}

/** A page's paper: `colour` lit by the scene, or as it is where `exact` says so. */
function paper(
  colour: Node<"vec3">,
  where: Node<"vec2">,
  { normals, exact, face }: { normals: Texture; exact: ReturnType<typeof exactness>; face: "flat" | "front" | "back" },
) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
  const side: Side = FrontSide;
  material.side = side;
  material.colorNode = vec4(colour, 1);
  material.normalNode = normalMap(texture(normals, where.mul(vec2(2.4, 3.2))), vec2(0.22));

  let shade: Node<"float"> = float(1);
  if (face !== "flat") {
    const curl = attribute<"vec2">("curl", "vec2");
    const round = curl.x;
    const strength = curl.y;
    // The hollow of the roll gets less light; its crown, on the other side, a little less.
    shade =
      face === "front"
        ? float(1).sub(smoothstep(0, 0.55, round).mul(strength).mul(0.2))
        : float(1).sub(sin(round.mul(Math.PI)).mul(strength).mul(0.1));
  }
  material.outputNode = vec4(mix(output.rgb.mul(vec3(...LYING_FLAT)).mul(shade), colour, exact), 1);
  return material;
}
