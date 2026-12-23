/**
 * Depth of field (DESIGN.md, Effects: Tilt-shift), felt while the camera travels and gone
 * at rest. On a wide screen it is worked out live; on a tall one, where that costs too
 * much, the far view through the window is a picture blurred beforehand.
 */
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import {
  CanvasTexture,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  RenderPipeline,
  SRGBColorSpace,
  type Camera,
  type Scene,
  type WebGPURenderer,
} from "three/webgpu";
import { pass, texture, uniform, uv, mix, vec4 } from "three/tsl";
import type { Room } from "./drawing";
import type { Night } from "./materials";

export function liveFocus(renderer: WebGPURenderer, scene: Scene, camera: Camera) {
  const amount = uniform(0);
  const distance = uniform(5);
  const sharp = pass(scene, camera);
  const colour = sharp.getTextureNode();
  const soft = dof(colour, sharp.getViewZNode(), distance, uniform(1.6), amount.mul(2.4));
  const pipeline = new RenderPipeline(renderer);
  // What is not drawn stays clear, so the page behind shows as it does without this.
  pipeline.outputNode = vec4((soft as unknown as typeof colour).rgb, colour.a);
  return {
    render(blur: number, focus: number) {
      amount.value = blur;
      distance.value = focus;
      pipeline.render();
    },
    dispose() {
      pipeline.dispose();
      sharp.dispose();
    },
  };
}

/** The sky and hills painted very small: drawn large again, they are soft. */
function paintFarView(room: Room, dark: boolean, colour: (paint: string, dark: boolean) => string) {
  const seen = ["outside", "cloudNear", "cloudFar", ...(dark ? ["nightSky", "moon"] : ["daySky"])];
  const far = room.cards.filter((card) => seen.includes(card.hinge) && !card.small);
  const sky = far.find((card) => card.piece === "sky")!;
  const numbers = sky.d.match(/-?[\d.]+/g)!.map(Number);
  const xs = numbers.filter((_, i) => i % 2 === 0);
  const ys = numbers.filter((_, i) => i % 2 === 1);
  const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  const scale = 0.3;
  const canvas = new OffscreenCanvas(Math.ceil(box.width * scale), Math.ceil(box.height * scale));
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.translate(-box.x, -box.y);
  for (const card of [...far].sort((a, b) => a.z - b.z)) {
    context.fillStyle = colour(card.paint, dark);
    context.fill(new Path2D(card.d));
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = false;
  return { map, box };
}

export function farView(room: Room, night: Night, colour: (paint: string, dark: boolean) => string) {
  const day = paintFarView(room, false, colour);
  const dusk = paintFarView(room, true, colour);
  const amount = uniform(0);
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.colorNode = mix(texture(day.map, uv()), texture(dusk.map, uv()), night).rgb;
  material.opacityNode = amount;
  const { x, y, width, height } = day.box;
  const geometry = new PlaneGeometry(width / 100, height / 100);
  const mesh = new Mesh(geometry, material);
  mesh.position.set((x + width / 2) / 100, -(y + height / 2) / 100, -0.033);
  mesh.visible = false;
  return {
    mesh,
    show(blur: number) {
      amount.value = blur;
      mesh.visible = blur > 0.01;
    },
    dispose() {
      day.map.dispose();
      dusk.map.dispose();
      material.dispose();
      geometry.dispose();
      mesh.removeFromParent();
    },
  };
}
