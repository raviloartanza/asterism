/**
 * The light that comes from between the pages as the book opens (DESIGN.md, Effects: Light
 * from the pages): on a laptop a lamp in the gap, whose shadow the lifting leaves throw, a
 * sheet of its light on the pages, and another on the sky round the book; on a tablet and a
 * phone the one sheet on the pages. No fog and no bloom: the sheets are flat gradients.
 */
import { Mesh, MeshBasicNodeMaterial, PlaneGeometry, SpotLight, type Color } from "three/webgpu";
import { float, length, mix, smoothstep, uniform, uv, vec2 } from "three/tsl";
import { HEIGHT } from "./binding";
import { colourOf } from "./tokens";

/** How broad the sheet of light on the pages is, from the channel outward. */
const SPILL = 0.78;
/** How far toward the fore edge the light on the sky starts. */
const GAP = 1;
/** The lamp's strength at the light's height. */
const LAMP = 0.9;

const night = () => document.documentElement.dataset.theme !== "light";

/** The lamp in the gap: made with the stage, so that its programs are, and dark until called. */
export function gapLamp() {
  // It stands over the right-hand page and looks across to the board as that swings, so that
  // the page under it gets no bright spot of its own.
  const lamp = new SpotLight(0xffffff, 0, 0, 0.9, 1, 2);
  lamp.position.set(0.55, -0.1, 0.36);
  lamp.target.position.set(-0.4, 0.05, 0.3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(512);
  lamp.shadow.camera.near = 0.04;
  lamp.shadow.camera.far = 2.5;
  lamp.shadow.radius = 6;
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.01;
  // Its shadow is drawn only while it shines.
  lamp.shadow.autoUpdate = false;
  lamp.shadow.needsUpdate = true;
  return lamp;
}

/** A sheet of light: `amount` of it shows, where its falloff says. */
function sheet(width: number, height: number, shape: (colour: ReturnType<typeof uniform<"color", Color>>) => void) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const colour = uniform(colourOf("gold")) as ReturnType<typeof uniform<"color", Color>>;
  shape(colour);
  const geometry = new PlaneGeometry(width, height);
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  return { mesh, material, geometry, colour };
}

export function glowSheets(laptop: boolean) {
  const amount = uniform(0);
  const day = uniform(0);

  // On the pages: brightest along the channel, fading outward and toward head and foot.
  const pages = sheet(SPILL, HEIGHT * 1.06, () => {});
  const at = uv();
  const out = float(1).sub(smoothstep(0, 1, at.x));
  const middle = float(1).sub(smoothstep(0.18, 0.52, at.y.sub(0.5).abs()));
  pages.material.colorNode = pages.colour;
  pages.material.opacityNode = out.mul(out).mul(middle).mul(amount).mul(mix(float(0.62), float(0.5), day));
  pages.mesh.position.set(SPILL / 2, 0, 0.0022);

  // Round the book, on the sky: by night a warm breath of light; by day, the other way about,
  // the surround sinks a little so that the light on ivory still reads.
  const sky = laptop ? sheet(4.6, 3.4, () => {}) : null;
  if (sky) {
    const far = length(at.sub(vec2(0.5, 0.5)).mul(vec2(2, 2.3)));
    const breath = float(1).sub(smoothstep(0, 1, far));
    const sunk = smoothstep(0.28, 1.05, far);
    sky.material.colorNode = sky.colour;
    sky.material.opacityNode = mix(breath.mul(breath).mul(0.5), sunk.mul(0.3), day).mul(amount);
    sky.mesh.position.set(0.1, 0, -0.16);
  }

  const theme = () => {
    const dark = night();
    day.value = dark ? 0 : 1;
    pages.colour.value.copy(dark ? colourOf("gold").lerp(colourOf("white"), 0.35) : colourOf("gold").lerp(colourOf("white"), 0.1));
    // Candle light on the night sky: the warmer of the two golds, or it turns olive on blue.
    sky?.colour.value.copy(dark ? colourOf("ochre") : colourOf("leather").lerp(colourOf("ochre"), 0.45));
  };
  theme();

  const meshes = [pages.mesh, ...(sky ? [sky.mesh] : [])];

  return {
    meshes,
    /**
     * How bright the light is, 0 to 1, and the lamp with it. It comes out of the gap: while
     * the cover is still nearly shut, the light on the sky lies toward the fore edge.
     */
    set(glow: number, lamp: SpotLight | null, opened = 1) {
      amount.value = glow;
      if (sky) sky.mesh.position.x = 0.1 + GAP * (1 - opened);
      for (const mesh of meshes) mesh.visible = glow > 0.002;
      if (lamp) {
        lamp.intensity = glow * LAMP;
        lamp.shadow.autoUpdate = glow > 0.002;
      }
    },
    theme,
    dispose() {
      for (const part of [pages, sky]) {
        part?.geometry.dispose();
        part?.material.dispose();
      }
    },
  };
}
