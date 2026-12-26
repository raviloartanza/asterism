/**
 * The closed book as the scene holds it: the model, the room it is lit in, its lights, the
 * camera that shows its cover where the drawing has it, and what moves. A museum's one soft
 * key from the upper left; a cool fill from the sky by night and the warm sheet's by day. It
 * holds still while its stars are joined, and then only a small lamp follows the pointer;
 * once it has its gold it turns a little toward the pointer, with weight (PRD FR-47).
 */
import {
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshStandardNodeMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene as Stage,
  type WebGPURenderer,
} from "three/webgpu";
import { color, float, fract, mix, step, texture, uv } from "three/tsl";
import { CLOSED_BOOK } from "@/book/closed-book";
import { PAGE_WIDTH } from "@/book/types";
import { BANDS, closedBookInPieces, SPINE_MIDDLE, UNDER_CLASP } from "./closed-model";
import { studio } from "./environment";
import { leather, type Skin } from "./leather";
import { brass, engraved, gilt, shade } from "./metals";
import { createFollower, sway, tiltFor, type Toward } from "./motion";
import { colourOf } from "./tokens";
import { aim, closedFraming, framing } from "./framing";
import { BOOK } from "./view";

/** How long the weight of the book, and of the lamp's light, take to answer. */
const WEIGHT = 130;
const LAMP = 90;
const SWAY = 2400;

const night = () => document.documentElement.dataset.theme !== "light";

const goldTexture = (canvas: HTMLCanvasElement) => {
  const made = new CanvasTexture(canvas);
  made.anisotropy = 8;
  return made;
};

/** The silk of the head bands, as in the open book: two turns of one colour, two of the other. */
function silk() {
  const made = new MeshStandardNodeMaterial({ roughness: 0.42 });
  const pale = color(colourOf("ivory").multiplyScalar(0.9));
  // The cord carries 34 turns (closed-model.ts), eight and a half pairs of pairs.
  made.colorNode = mix(color(colourOf("rubric")), pale, step(0.5, fract(uv().x.mul(8.5))));
  made.aoNode = float(0.7);
  return made;
}

/** Lets the page answer between two pieces of the building, so that none of them holds it long. */
export const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

export async function closedStage(renderer: WebGPURenderer, skin: Skin) {
  const stage = new Stage();
  const camera = new PerspectiveCamera();
  aim(camera, closedFraming(framing()));

  // The sheet of gold: none yet. Its size never changes, so another takes its place.
  const none = document.createElement("canvas");
  none.width = none.height = 4;
  const context = none.getContext("2d")!;
  context.fillRect(0, 0, 4, 4);
  let sheet = goldTexture(none);
  const gold = texture(sheet);
  const fore = BOOK.width;
  const half = BOOK.height / 2;
  const gilded = leather(colourOf, skin, { fore, half }, { sheet: gold, spine: SPINE_MIDDLE, bands: BANDS, clasp: UNDER_CLASP });
  // Turned in over the head band, where little light reaches.
  const cap = leather(colourOf, skin, { fore, half });
  cap.aoNode = float(0.85);
  const materials = {
    gilded,
    cap,
    leather: leather(colourOf, skin, { fore, half }),
    gilt: gilt(colourOf, skin.mottle, [-BOOK.board, -BOOK.board - BOOK.block]),
    brass: brass(colourOf, skin.mottle),
    engraved: engraved(colourOf, skin.mottle),
    silk: silk(),
    hollow: new MeshStandardNodeMaterial({ color: colourOf("leather").multiplyScalar(0.3), roughness: 1, envMapIntensity: 0.3 }),
  };
  const making = closedBookInPieces(materials);
  let made = making.next();
  while (!made.done) {
    await breathe();
    made = making.next();
  }
  const book = made.value;

  // The book turns about its own middle.
  const pivot = [BOOK.width / 2, 0, -BOOK.thickness / 2] as const;
  book.group.position.set(-pivot[0], -pivot[1], -pivot[2]);
  const held = new Stage();
  held.position.set(...pivot);
  held.add(book.group);
  stage.add(held);

  const margin = CLOSED_BOOK.frame;
  const across = (CLOSED_BOOK.width + margin.left + margin.right) / PAGE_WIDTH;
  const tall = (CLOSED_BOOK.height + margin.top + margin.bottom) / PAGE_WIDTH;
  const plane = new PlaneGeometry(across, tall);
  const shadeOf = shade(colourOf, [BOOK.width / 2, BOOK.height / 2]);
  const under = new Mesh(plane, shadeOf);
  under.position.set(BOOK.width / 2, 0, -BOOK.thickness - 0.002);
  stage.add(under);

  // The key hangs near enough that its light falls off across the cover, as a gallery lamp's does.
  const key = new PointLight(0xffffff, 8, 0, 2);
  key.position.set(BOOK.width / 2 - 0.75, 1.25, 1.55);
  const fill = new DirectionalLight(0xffffff, 0.5);
  // A small lamp that goes where the pointer goes, near the leather.
  const lamp = new PointLight(colourOf("white").lerp(colourOf("gold"), 0.3), 0, 0, 2);
  lamp.position.set(BOOK.width / 2, 0, 0.55);
  // By night a low light from behind finds the spine's round and the head, so that the book
  // stands clear of the sky. It is light on the leather, not an outline drawn round it.
  const back = new DirectionalLight(0xffffff, 0);
  back.position.set(-2, 0.7, -1.8);
  stage.add(key, fill, lamp, back);

  const prefilter = new PMREMGenerator(renderer);
  let room: { dispose(): void } | null = null;

  /** `picture` is the room of the theme in force, where it was painted beforehand. */
  const theme = (picture = studio(colourOf, night())) => {
    const dark = night();
    room?.dispose();
    const made = prefilter.fromEquirectangular(picture);
    picture.dispose();
    room = made;
    stage.environment = made.texture;
    stage.environmentIntensity = dark ? 0.85 : 0.8;
    key.color.copy(colourOf("white").lerp(colourOf("gold"), dark ? 0.16 : 0.1));
    key.intensity = dark ? 9.5 : 9;
    fill.color.copy(dark ? colourOf("dusk") : colourOf("ivory").lerp(colourOf("ochre"), 0.12));
    fill.intensity = dark ? 0.75 : 0.6;
    fill.position.set(...((dark ? [2.2, 0.5, 0.7] : [0.6, -1.8, 1]) as [number, number, number]));
    back.color.copy(colourOf("dusk").lerp(colourOf("white"), 0.35));
    back.intensity = dark ? 4.5 : 0.5;
    under.visible = !dark;
  };

  const turn = createFollower(WEIGHT);
  const glow = createFollower(LAMP);
  /** How bright the lamp is, 0 to 1. */
  const lit = createFollower(LAMP * 3);
  let swaying: number | null = null;
  let tilting = false;

  // Written anew in every frame, so that a frame makes nothing.
  const tilt = { x: 0, y: 0 };
  const swung = { x: 0, y: 0 };

  const pose = () => {
    tiltFor(turn, tilt);
    held.rotation.set(tilt.x, tilt.y, 0);
    lamp.position.x = BOOK.width / 2 + glow.x * 1.3;
    lamp.position.y = -glow.y * 1.3;
    lamp.intensity = lit.x * 0.42;
  };

  return {
    stage,
    camera,

    dress(canvas: HTMLCanvasElement) {
      const next = goldTexture(canvas);
      gold.value = next;
      sheet.dispose();
      sheet = next;
    },

    theme: () => theme(),

    /**
     * Lights the room and builds the programs of everything either theme shows, ahead of the
     * first frame, a piece at a time.
     */
    async compile() {
      // Painting the room, linking its first program, and filtering it each take the
      // processor a while: they stand apart, so that the page answers between.
      const dark = night();
      const picture = studio(colourOf, dark);
      await breathe();
      await prefilter.compileEquirectangularShader();
      await breathe();
      theme(night() === dark ? picture : undefined);
      await breathe();
      // The program that brings a frame to the screen is built by the first drawing, and where
      // programs are built one after the other it waits for all drawn before it: an empty
      // stage is drawn first, so that it waits for nothing.
      renderer.render(new Stage(), camera);
      under.visible = true;
      // One mesh at a time: each takes the processor a while to write its programs.
      const meshes: Object3D[] = [];
      stage.traverse((thing) => void ((thing as Mesh).isMesh && meshes.push(thing)));
      for (const mesh of meshes) {
        await breathe();
        await renderer.compileAsync(mesh, camera, stage);
      }
      under.visible = !night();
    },

    /** The pointer is here and the book holds still: only the light goes to it. */
    light({ x, y }: Toward) {
      tilting = false;
      swaying = null;
      turn.aim(0, 0);
      glow.aim(x, y);
      lit.aim(1, 0);
    },

    /** The pointer is here: the face turns a little toward it, and the light with it. */
    tilt({ x, y }: Toward) {
      tilting = true;
      swaying = null;
      turn.aim(x, y);
      glow.aim(x, y);
      lit.aim(0.5, 0);
    },

    sway() {
      tilting = true;
      swaying = 0;
    },

    /** One frame's worth of movement; false once nothing moves. */
    step(passed: number) {
      if (swaying !== null) {
        swaying += passed;
        sway(swaying / SWAY, swung);
        turn.aim(swung.x, swung.y);
        if (swaying >= SWAY) swaying = null;
      }
      turn.step(passed);
      glow.step(passed);
      lit.step(passed);
      pose();
      return swaying !== null || !turn.resting || !glow.resting || !lit.resting;
    },

    /** Put straight at once: nothing of a movement is left. */
    still() {
      swaying = null;
      tilting = false;
      turn.put(0, 0);
      glow.put(0, 0);
      lit.put(0, 0);
      pose();
    },

    get tilting() {
      return tilting;
    },

    dispose() {
      book.dispose();
      plane.dispose();
      shadeOf.dispose();
      Object.values(materials).forEach((material) => material.dispose());
      sheet.dispose();
      room?.dispose();
      prefilter.dispose();
    },
  };
}
