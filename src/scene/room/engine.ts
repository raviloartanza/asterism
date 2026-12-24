/**
 * The room drawn (docs/ARCHITECTURE.md, Components): its renderer, its light, its camera,
 * and its loop. The interface says where the Opening stands, the theme mode, where the
 * pointer is, and when to hold still; a frame is drawn only while something moves.
 *
 * Nothing here asks the page for anything: all it needs is given to it, so that it runs in a
 * worker, off the page's thread, or on that thread where a canvas cannot be handed over.
 */
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Color,
  DirectionalLight,
  ImageBitmapLoader,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Scene as Stage,
  Texture,
  Vector3,
} from "three/webgpu";
import { uniform } from "three/tsl";
import { bezier, easeOf } from "../ease";
import { bookLight } from "../materials";
import { createRenderer } from "../graphics";
import { fibreNormals } from "../textures";
import { shelfBooks, type ShelfBook } from "./books";
import { buildRoom, UNIT } from "./build";
import { drawRoom } from "./drawing";
import { FOV, framingFor, frontalPose, newPose, poseAt, type Pose, type Rect, type View } from "./framing";
import { cardMaterial, grainTexture, haloMaterial, haloTexture, shadeMaterial, shadeTexture } from "./materials";
import { lag, parallax } from "./motion";
import { travel } from "./opening";
import { budgetFor, createFrameTimes, QUALITY, ratioAt, stepFor } from "./quality";
import { sheetAddress, sheetLeaves, SHEET_LAYERS } from "./sheet";
import { farView, liveFocus } from "./soft";

/** The tokens of tokens.css the room draws with, read by the page. */
export type RoomTokens = {
  /** Each colour as sRGB hex, by its token's name without `--color-`. */
  colours: Record<string, number>;
  /** The curves as CSS writes them. */
  popEase: string;
  openEase: string;
  /** Milliseconds. */
  parallax: number;
  nightfall: number;
  reduced: number;
  shelfHover: number;
};

/** What the page knows of its own size. */
export type RoomSize = {
  view: View;
  /** Where the first paint draws the folded sheet, in the view's pixels. */
  sheet: Rect;
  /** The device's pixels for each CSS pixel, and the window's width. */
  ratio: number;
  width: number;
};

export type RoomInit = RoomSize & { night: boolean; p: number; tokens: RoomTokens };

export type RoomEvents = {
  onLost: () => void;
  /** The frame rate and quality step, for the staging readout. */
  onReadout: (text: string) => void;
};

export type Engine = {
  readonly backend: "webgpu" | "webgl2";
  /** Shows the room `p` of the way through the Opening. */
  progress(p: number): void;
  /** Turns the room to night or day: over its full time, a short one, or at once. */
  theme(night: boolean, within: "full" | "short" | "none"): void;
  /** The pointer's place across the view, -1 to 1 each way. */
  pointer(x: number, y: number): void;
  /** Whether nothing in the room may move by itself. */
  still(still: boolean): void;
  /** Stops all drawing while the room is out of sight. */
  pause(paused: boolean): void;
  /** Stops all drawing while the whole page is hidden. */
  hidden(hidden: boolean): void;
  resize(size: RoomSize): void;
  /** Puts these books on the shelf, `away` among them left out; done when they are drawn. */
  shelve(books: ShelfBook[], away: string | null): Promise<void>;
  /** The book that leans out, or none. */
  lean(key: string | null): void;
  /** Slides a row's books to the left by `offset`, in the world's units. */
  slide(row: 0 | 1, offset: number): void;
  /**
   * A book is about to be taken: the camera holds where it is until `release`, and tells
   * where that is and how far the book has leaned out.
   */
  grab(key: string): { leaned: number; camera: Pose; step: number };
  /** Takes a book of the visitor's off the shelf, or puts it back; done when it is drawn. */
  lift(key: string | null): Promise<void>;
  /** The room as it now stands, as a picture, paused or not; none while the page is hidden. */
  picture(): Promise<ImageBitmap | null>;
  release(): void;
  dispose(): void;
};

const nightfall = bezier(0.4, 0, 0.3, 1);
/** A camera that covers this much of the world each second is at full blur. */
const FAST = 2.2;

const breathe = () => new Promise<void>((done) => setTimeout(done));

export async function createEngine(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  init: RoomInit,
  events: RoomEvents,
): Promise<Engine> {
  const { renderer, backend, rest, unlisten } = await createRenderer(events.onLost, canvas);
  await breathe();

  const { tokens } = init;
  const colourOf = (name: string) => new Color(tokens.colours[name]);
  let size: RoomSize = init;
  const view: View = { ...init.view };
  const framing = framingFor(view);
  const room = drawRoom(framing);

  const stage = new Stage();
  const camera = new PerspectiveCamera(FOV, view.width / view.height, 0.5, 60);
  const night = uniform(init.night ? 1 : 0);
  const lamplight = colourOf("lamplight");

  const grain = grainTexture();
  await breathe();
  const fibre = fibreNormals(256);
  await breathe();
  const shadeMap = shadeTexture();
  const haloMap = haloTexture();
  const card = cardMaterial({ grain, normals: fibre, night, lamplight });
  const shade = shadeMaterial(shadeMap, colourOf("ink"));
  const halo = haloMaterial(haloMap, lamplight, night);
  const openEase = easeOf(tokens.openEase);

  // Cut a piece at a time, giving the thread back every few milliseconds.
  const work = buildRoom(room, {
    card,
    shade,
    halo,
    paint: (paint, dark) => colourOf(`${dark ? "night" : "day"}-${paint}`),
    eases: { pop: easeOf(tokens.popEase), open: openEase },
  });
  let step = work.next();
  let since = performance.now();
  while (!step.done) {
    if (performance.now() - since > 8) {
      await breathe();
      since = performance.now();
    }
    step = work.next();
  }
  const model = step.value;
  stage.add(model.group);

  const leaves = sheetLeaves(night, grain, { open: openEase });
  stage.add(leaves.group);
  // Decoded off the thread that draws, and turned over as they are decoded.
  const loader = new ImageBitmapLoader();
  loader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
  const pictures = (dark: boolean) =>
    Promise.all(
      SHEET_LAYERS.map(async (layer) => {
        const map = new Texture(await loader.loadAsync(sheetAddress(layer, dark)));
        map.flipY = false;
        map.needsUpdate = true;
        leaves.picture(layer, dark, map);
        renderer.initTexture(map);
        return map;
      }),
    );

  // ——— The books on the shelf, lit as they will be in hand ———

  const bookGlow = bookLight(colourOf);
  const board = (name: "boardHigh" | "boardLow") => {
    const [x, y, z] = room.hinges[name].at;
    return { object: model.group.getObjectByName(name)!, at: new Vector3(x / UNIT, -y / UNIT, z / UNIT) };
  };
  const books = shelfBooks({
    into: stage,
    room,
    boards: [board("boardHigh"), board("boardLow")],
    colour: colourOf,
    fibres: fibre,
    light: bookGlow,
    shade,
  });

  // ——— Light: one key from the window side, a soft fill, and the lamps by night ———

  const dayKey = colourOf("white").lerp(colourOf("corn"), 0.1);
  const moonKey = colourOf("glint").lerp(colourOf("day-hill-far"), 0.7);
  const key = new DirectionalLight(dayKey.clone(), 2.7);
  key.position.set(-2.4, 4.6, 4.2);
  key.target.position.set(0, 1.2, 0.4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3, near: 0.5, far: 14 });
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  key.shadow.autoUpdate = false;
  stage.add(key, key.target);

  await breathe();
  const prefilter = new PMREMGenerator(renderer);
  const surroundings = new RoomEnvironment();
  const environment = prefilter.fromScene(surroundings, 0.04, 0.1, 100, { size: 64 });
  stage.environment = environment.texture;
  surroundings.dispose();
  prefilter.dispose();

  const lampAt = room.halos[0];
  const lamps = [
    // The lamp on its thread.
    { at: [lampAt.x / 100, -lampAt.y / 100 - 0.2, 1.5], power: 2.4 },
    // The light under the shelf's edges; a wide screen only, for a lamp costs on every pixel.
    ...(framing.kind === "wide" ? [{ at: [0, 1.5, 1.45], power: 0.7 }] : []),
  ].map(({ at, power }) => {
    const lamp = new PointLight(lamplight, 0, 6, 1.6);
    lamp.position.set(at[0], at[1], at[2]);
    stage.add(lamp);
    return { lamp, power };
  });

  const light = (n: number) => {
    key.color.copy(dayKey).lerp(moonKey, n);
    // The night's paints are dark already; the light only cools and softens.
    key.intensity = 2.7 - 0.8 * n;
    stage.environmentIntensity = 0.46 - 0.02 * n;
    for (const { lamp, power } of lamps) lamp.intensity = power * Math.max(0, n * 1.4 - 0.4);
  };

  // ——— The camera ———

  let frontal = frontalPose(size.sheet, view);
  const pose = newPose();
  const last = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  const right = new Vector3();
  const up = new Vector3(0, 1, 0);
  const way = travel(0);
  const turned = { yaw: 0, pitch: 0 };
  const goal = { yaw: 0, pitch: 0 };

  const aim = (p: number) => {
    poseAt(p, framing, view, frontal, pose);
    to.set(pose.to[0], pose.to[1], pose.to[2]);
    from.set(pose.from[0], pose.from[1], pose.from[2]).sub(to);
    if (turned.yaw || turned.pitch) {
      from.applyAxisAngle(up, turned.yaw);
      right.set(from.z, 0, -from.x).normalize();
      from.applyAxisAngle(right, -turned.pitch);
    }
    camera.position.copy(from.add(to));
    camera.lookAt(to);
  };

  // ——— Quality ———

  const times = createFrameTimes(24);
  let quality = 0;
  let ratio = 0;
  const report = (average: number | null) => {
    events.onReadout(`${average ? Math.round(1000 / average) : "–"} fps · step ${quality} · ${backend}`);
  };

  const apply = () => {
    const next = QUALITY[quality];
    const wanted = ratioAt(quality, size.ratio);
    if (wanted !== ratio) {
      ratio = wanted;
      renderer.setPixelRatio(ratio);
      renderer.setSize(view.width, view.height, false);
    }
    const shadow = framing.kind === "wide" ? next.shadow : Math.min(1024, next.shadow);
    if (key.shadow.mapSize.x !== shadow) {
      key.shadow.mapSize.setScalar(shadow);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      key.shadow.needsUpdate = true;
    }
    model.small(next.small);
  };
  apply();
  report(null);

  const live = framing.kind === "wide" && QUALITY[0].depthOfField ? liveFocus(renderer, stage, camera) : null;
  const far =
    framing.kind === "wide"
      ? null
      : farView(room, night, (paint, dark) => `#${colourOf(`${dark ? "night" : "day"}-${paint}`).getHexString()}`);
  if (far) stage.add(far.mesh);

  // ——— The loop ———

  let shown = false;
  let p = init.p;
  let drawnP = -1;
  let blur = 0;
  let still = false;
  let paused = false;
  let hidden = false;
  let dirty = true;
  let idled = 0;
  let request = 0;
  let previous = 0;
  let drawnAt = 0;
  /** Whether the frame before was drawn for movement, for sway, or not at all. */
  let judged: boolean | null = null;
  const fall = { from: night.value, to: night.value, start: 0, lasts: 0 };

  const draw = (now: number, elapsed: number) => {
    if (fall.lasts) {
      const t = Math.min(1, (now - fall.start) / fall.lasts);
      night.value = fall.from + (fall.to - fall.from) * nightfall(t);
      if (t >= 1) fall.lasts = 0;
      key.shadow.needsUpdate = true;
    }
    if (p !== drawnP) key.shadow.needsUpdate = true;

    model.pose(p, night.value, idled);
    books.follow();
    bookGlow.night.value = night.value;
    leaves.pose(p);
    light(night.value);
    aim(p);

    // The blur follows how fast the camera travels, and is gone when it rests.
    const speed = shown && elapsed > 0 ? camera.position.distanceTo(last) / (elapsed / 1000) : 0;
    last.copy(camera.position);
    const travelling = p > 0.3 && p < 1 && p !== drawnP;
    blur = lag(blur, travelling ? Math.min(1, speed / FAST) : 0, elapsed || 16, 110);
    if (blur < 0.02) blur = 0;
    // Close to the window the hills are what is looked at: they stay sharp there.
    travel(p, way);
    far?.show(blur * (1 - way.atWindow * (1 - way.back)));
    if (live && blur > 0 && QUALITY[quality].depthOfField) live.render(blur, camera.position.distanceTo(to));
    else renderer.render(stage, camera);
    drawnP = p;
    shown = true;
  };

  const moving = () =>
    dirty || p !== drawnP || fall.lasts > 0 || blur > 0 || turned.yaw !== goal.yaw || turned.pitch !== goal.pitch || books.moving();
  /** While a book is being taken nothing moves by itself: the room is held where it is. */
  let held = false;
  const idling = () => p >= 1 && !still && !held && QUALITY[quality].idle;

  const tick = (now: number) => {
    request = 0;
    const busy = moving();
    // What only sways is drawn half as often.
    if (!busy && now - drawnAt < 30) {
      request = requestAnimationFrame(tick);
      return;
    }
    const elapsed = previous ? Math.min(100, now - previous) : 16;
    previous = now;
    drawnAt = now;

    // Frame times are judged only between two frames of a kind, drawn one after the other.
    if (judged !== null && judged !== busy) times.clear();
    else if (judged !== null) {
      times.add(elapsed);
      const average = times.average();
      if (average !== null) {
        const next = stepFor(quality, average, budgetFor(size.width, busy));
        report(average);
        if (next !== quality) {
          quality = next;
          apply();
          times.clear();
        }
      }
    }
    judged = busy;

    if (turned.yaw !== goal.yaw || turned.pitch !== goal.pitch) {
      turned.yaw = lag(turned.yaw, goal.yaw, elapsed, tokens.parallax);
      turned.pitch = lag(turned.pitch, goal.pitch, elapsed, tokens.parallax);
    }
    if (idling()) idled += elapsed / 1000;
    else if (!held) idled = 0;
    books.tick(elapsed, still ? 0 : tokens.shelfHover);
    dirty = false;
    draw(now, elapsed);
    if (moving() || idling()) request = requestAnimationFrame(tick);
    else {
      previous = 0;
      judged = null;
      rest();
    }
  };

  const wake = () => {
    if (!request && !paused && !hidden && shown) request = requestAnimationFrame(tick);
  };
  const halt = () => {
    cancelAnimationFrame(request);
    request = 0;
    previous = 0;
    judged = null;
    rest();
  };

  // Everything is compiled and on the graphics card before it is first asked for.
  await pictures(init.night);
  await breathe();
  model.pose(1, 1, 0);
  books.follow();
  leaves.pose(0);
  light(1);
  aim(1);
  await renderer.compileAsync(stage, camera);
  await breathe();
  for (const map of [grain, fibre, shadeMap, haloMap] as Texture[]) renderer.initTexture(map);
  await breathe();
  // The depth of field has shaders of its own, built now and not at the first scroll.
  live?.render(0, 5);
  await breathe();
  // The first frame is what the page shows by now (the folded sheet again, before any
  // scroll), so that the page can change over to it unseen.
  const first = () => {
    dirty = false;
    key.shadow.needsUpdate = true;
    draw(performance.now(), 0);
    rest();
  };
  first();

  /** Draws the room as it now stands, paused or not, and waits for it to reach the screen. */
  const redraw = async () => {
    if (hidden) return;
    draw(performance.now(), 0);
    rest();
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  };
  // The other theme mode's pictures are fetched when nothing else waits.
  void pictures(!init.night).then(wake);

  return {
    backend,

    progress(next) {
      p = next;
      wake();
    },

    theme(dark, within) {
      const target = dark ? 1 : 0;
      if (target === fall.to && !fall.lasts) return;
      fall.from = night.value;
      fall.to = target;
      fall.start = performance.now();
      fall.lasts = within === "none" ? 0 : within === "full" ? tokens.nightfall : tokens.reduced;
      if (!fall.lasts) night.value = target;
      dirty = true;
      wake();
    },

    pointer(x, y) {
      if (still || held) return;
      parallax(x, y, goal);
      wake();
    },

    still(value) {
      still = value;
      if (still) {
        idled = 0;
        goal.yaw = goal.pitch = turned.yaw = turned.pitch = 0;
        dirty = true;
      }
      wake();
    },

    pause(value) {
      paused = value;
      if (paused) halt();
      else {
        dirty = true;
        wake();
      }
    },

    hidden(value) {
      hidden = value;
      if (hidden) halt();
      else wake();
    },

    async shelve(list, away) {
      books.set(list, away);
      await renderer.compileAsync(stage, camera);
      dirty = true;
      await redraw();
      wake();
    },

    lean(key) {
      books.lean(key);
      wake();
    },

    slide(row, offset) {
      books.slide(row, offset);
      dirty = true;
      wake();
    },

    grab(key) {
      held = true;
      goal.yaw = turned.yaw;
      goal.pitch = turned.pitch;
      aim(p);
      // Where the camera looks does not move with the pointer; only where it stands does.
      const at = camera.position;
      return { leaned: books.leanedOf(key), camera: { from: [at.x, at.y, at.z], to: [to.x, to.y, to.z] }, step: quality };
    },

    async lift(key) {
      books.lift(key);
      dirty = true;
      await redraw();
    },

    async picture() {
      if (hidden) return null;
      draw(performance.now(), 0);
      rest();
      // Asked for in the task that drew it, or the graphics card has taken the frame back.
      return createImageBitmap(canvas);
    },

    release() {
      held = false;
      wake();
    },

    resize(next) {
      size = next;
      const { width, height } = next.view;
      view.width = width;
      view.height = height;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      frontal = frontalPose(next.sheet, view);
      dirty = true;
      wake();
    },

    dispose() {
      paused = true;
      halt();
      unlisten();
      live?.dispose();
      far?.dispose();
      leaves.dispose();
      books.dispose();
      model.dispose();
      for (const material of [card, shade, halo]) material.dispose();
      for (const map of [grain, fibre, shadeMap, haloMap]) map.dispose();
      environment.dispose();
      key.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
