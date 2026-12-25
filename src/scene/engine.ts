/**
 * The renderer, the light, the camera, and the loop of one book. In hand it is seen by the
 * room's camera, so that it takes over the book on the shelf unseen; open, the camera looks
 * straight down and is placed by the book's layout, so that the flat page lies exactly over
 * the 3D one. A frame is drawn only when something moves.
 */
import { gsap } from "gsap";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  CanvasTexture,
  DirectionalLight,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene as Stage,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three/webgpu";
import type { Layout } from "@/book/open-book";
import type { Model } from "@/book/types";
import { BOOK_MODELS } from "./books";
import { HEIGHT, TOP, type BookBody, type BookModel } from "./books/model";
import { inHand, matrixOf, newPlacement, onShelf } from "./books/place";
import { foldFor, follow, newFold, pathAt, progressAt, type Sheet, type Target } from "./curl";
import { stagingReadout } from "./canvas";
import { createRenderer } from "./graphics";
import { liftedLeaves, type LeafPictures } from "./lifted";
import { bookLight, exactness, LAMPWARD, paperPage, punchedStrip } from "./materials";
import type { Pose, Rect } from "./room/framing";
import { budgetFor, ratioAt, QUALITY, stepFor } from "./room/quality";
import { BOOK, SCALE, type Stand } from "./room/rows";
import { punchedSheet } from "./sheet";
import { tableSheet } from "./table";
import { fibreNormals } from "./textures";
import { colourOf, motionTokens } from "./tokens";

/** The pictures of the pages that lie open. */
export type Sides = { left: HTMLCanvasElement | null; right: HTMLCanvasElement | null };

export type View = {
  layout: Layout;
  pages: Sides;
  /** How far through the book, 0 to 1. */
  read: number;
  /** The pages that lift with the cover as it swings. */
  leaves?: LeafPictures | null;
};

export type SheetSpec = {
  /** 1 turns toward the end of the book, -1 toward its start. */
  direction: 1 | -1;
  held: "top" | "bottom";
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  /** The resting pages before the turn, under the sheet, and after it. */
  before: Sides;
  under: Sides;
  after: Sides;
  /** How far through the book once the sheet has landed, turned or fallen back. */
  read: { before: number; after: number };
};

export type TurnHandle = {
  /** The page turns by itself. */
  play(): void;
  /** The held corner goes to this point, in CSS pixels of the view. */
  drag(x: number, y: number): void;
  /** Let go, moving at `velocity` CSS pixels each millisecond, rightward positive. */
  release(velocity: number): void;
  /** Lands at once. */
  finish(): void;
};

/** A book as the room has it at the moment it is taken. */
export type Taken = {
  model: Model;
  /** Where it stands, and how far it has leaned out, 0 to 1. */
  stand: Stand;
  leaned: number;
  /** The room's camera, and where in the window the room is drawn, in CSS pixels. */
  camera: Pose;
  frame: Rect;
  night: boolean;
  /** The room's quality step: a device that could not do better for the room starts there. */
  step: number;
};

/** The pictures of a book's labels, as the page painted them. */
export type Labels = { spine: HTMLCanvasElement | null; cover: HTMLCanvasElement | null };

export type Scene = {
  readonly backend: "webgpu" | "webgl2";
  /** Paints a closed book and builds its programs while it only leans, so that taking it does not wait. */
  ready(model: Model, stand: Stand): void;
  /** Draws the closed book exactly where it stands, on a clear ground, over the room. */
  hold(taken: Taken): Promise<void>;
  /** Puts the pictures on its labels, or paints them again. */
  dress(labels: Labels): void;
  /** Pulls the held book off the shelf and brings it to the visitor. */
  pull(done: () => void): void;
  /** Takes it back, to stand at `stand`. */
  putBack(stand: Stand, done: () => void): void;
  /** Under reduced motion nothing travels: what was fades into what is. */
  still(still: boolean): void;
  /** Where the held book shows in the window, in CSS pixels. */
  outline(): Rect | null;
  /** Opens the cover, and lays the book flat at the view's layout and pages. */
  opening(view: View, done: () => void): void;
  /** Closes the book, open at `view`, and brings it up to the hand, to go home after. */
  closing(view: View, home: Taken, done: () => void): void;
  /** Whatever is under way comes to its end at once. */
  finish(): void;
  /** The window changed while the book is closed: `frame` is where the room now is. */
  reframe(frame: Rect, camera: Pose, stand: Stand): void;
  /** Draws the book at rest. */
  show(view: View): void;
  /** Hands pictures to the graphics card ahead of a turn. */
  prepare(pictures: HTMLCanvasElement[]): void;
  /**
   * Lays the sheet over the page it starts on, in its exact colours, and draws it at once.
   * `done` is told, in the frame that shows the result, whether the page was turned.
   */
  turn(spec: SheetSpec, done: (turned: boolean) => void): TurnHandle;
  /** The theme mode changed. */
  theme(): void;
  dispose(): void;
};

const FOV = 22;
/** The room's camera, which a book in hand is seen by. */
const HAND_FOV = 30;
/** Towards the key light: the room's on the shelf, and the open book's. */
const SHELF_KEY = new Vector3(-0.42, 0.6, 0.67).normalize();
const OPEN_KEY = new Vector3(-1.5, 1.9, 2.3).normalize();
const UP = new Vector3(0, 1, 0);
/** A book slid this far forward is clear of the shelf. */
const OUT = BOOK.depth + 0.09;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** How quickly the held corner reaches the pointer: the paper lags a little. */
const LAG = 40;
/** A flick this fast, in page widths a millisecond, turns the page whatever its place. */
const FLICK = 0.0006;

export async function createScene(host: HTMLElement, onLost: () => void): Promise<Scene> {
  const { renderer, canvas, backend, rest, unlisten } = await createRenderer(onLost);
  host.prepend(canvas);

  const stage = new Stage();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);

  // The window side, upper left.
  const key = new DirectionalLight(colourOf("white").lerp(colourOf("corn"), 0.12), 2.6);
  key.position.set(-1.5, 1.9, 2.3);
  key.castShadow = true;
  const shadow = key.shadow;
  shadow.mapSize.setScalar(window.innerWidth < 768 ? 1024 : 2048);
  Object.assign(shadow.camera, { left: -1.6, right: 1.6, top: 1.3, bottom: -1.3, near: 0.5, far: 7 });
  shadow.radius = 5;
  shadow.bias = -0.0002;
  shadow.normalBias = 0.004;
  stage.add(key);

  const prefilter = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = prefilter.fromScene(room, 0.04);
  stage.environment = environment.texture;
  stage.environmentIntensity = 0.42;
  room.dispose();
  prefilter.dispose();

  const fibre = fibreNormals();
  const table = tableSheet(fibre);
  stage.add(table.mesh);
  renderer.setClearColor(0x000000, 0);

  // ——— The book itself, made for the model and the thickness asked of it ———

  const light = bookLight(colourOf);
  const models = new Map<Model, ReturnType<BookModel>>();
  let body: BookBody | null = null;
  let made = "";
  /** What book is, or was last, in hand: a book shown without being taken is a Linen. */
  let kind: { model: Model; depth: number } = { model: "linen", depth: 0.2 / SCALE };
  let labelled: (Texture | null)[] = [];

  // Pictures of pages, each made into a texture once.
  const textures = new Map<HTMLCanvasElement, CanvasTexture>();
  const pictureOf = (picture: HTMLCanvasElement) => {
    let made = textures.get(picture);
    if (!made) {
      made = new CanvasTexture(picture);
      made.colorSpace = SRGBColorSpace;
      made.minFilter = LinearMipmapLinearFilter;
      made.anisotropy = renderer.getMaxAnisotropy();
      textures.set(picture, made);
    }
    return made;
  };

  const blank = document.createElement("canvas");
  blank.width = blank.height = 2;
  const exact = exactness();
  const leaf = () => paperPage({ picture: pictureOf(blank), normals: fibre, exact, face: "flat" });
  const flat = [leaf(), leaf()];
  const plane = new PlaneGeometry(1, HEIGHT);
  const resting = flat.map(({ material }) => {
    const mesh = new Mesh(plane, material);
    mesh.receiveShadow = true;
    mesh.visible = false;
    return mesh;
  });
  /** Beside each resting page, on a book whose leaves are on a wire, the strip it goes through. */
  const margins = flat.map((page, side) => {
    const strip = punchedStrip(page, { holes: pictureOf(blank), normals: fibre, exact, face: "flat", left: side === 0 });
    const mesh = new Mesh(plane, strip.material);
    mesh.receiveShadow = true;
    mesh.visible = false;
    resting[side].add(mesh);
    return { mesh, holes: strip.holes };
  });

  const bookOf = (model: Model, depth: number) => {
    const wanted = `${model} ${depth.toFixed(3)}`;
    if (body && made === wanted) return body;
    body?.group.removeFromParent();
    body?.dispose();
    made = wanted;
    let ready = models.get(model);
    if (!ready) models.set(model, (ready = BOOK_MODELS[model]({ colour: colourOf, fibres: fibre, light, lit: true })));
    const next = ready.make(depth);
    punched(next.punch);
    next.leaves.left.add(resting[0]);
    next.leaves.right.add(resting[1]);
    stage.add(next.group);
    body = next;
    return next;
  };

  const front = paperPage({ picture: pictureOf(blank), normals: fibre, exact, face: "front" });
  const back = paperPage({ picture: pictureOf(blank), normals: fibre, exact, face: "back" });
  const sheetStrips = [front, back].map((page, i) =>
    punchedStrip(page, { holes: pictureOf(blank), normals: fibre, exact, face: i ? "back" : "front" }),
  );
  const sheet = punchedSheet([front.material, back.material], [sheetStrips[0].material, sheetStrips[1].material]);
  for (const face of sheet.faces) {
    face.position.y = -HEIGHT / 2;
    face.visible = false;
    stage.add(face);
  }

  const leaves = liftedLeaves({ normals: fibre, exact, blank, textureOf: pictureOf });
  for (const { faces } of leaves.leaves) for (const face of faces) stage.add(face);

  /** Punches every leaf as the book now in hand is punched, or none. */
  function punched(punch: BookBody["punch"]) {
    const width = punch?.width ?? 0;
    const picture = punch?.picture ?? pictureOf(blank);
    margins.forEach(({ mesh, holes }, side) => {
      holes.value = picture;
      mesh.visible = width > 0;
      // Between the page and the spine, its middle half of each from the page's middle.
      mesh.scale.x = width || 1;
      mesh.position.x = (side === 0 ? 1 : -1) * (0.5 + width / 2);
    });
    sheet.punch(width);
    for (const strip of sheetStrips) strip.holes.value = picture;
    leaves.punch(width, picture);
  }

  const readout = stagingReadout(host);
  if (readout) Object.assign(readout.style, { top: "6px", bottom: "auto" });

  let layout: Layout | null = null;
  let kept: HTMLCanvasElement[] = [];
  let step = 0;
  const size = { width: 0, height: 0, resolution: 0 };
  const shape: Sheet = { width: 1, height: HEIGHT, gutter: 0.008 };
  const fold = newFold();
  const times = new Float32Array(60);
  let timed = 0;

  const report = (rate: number | null) => {
    if (readout) readout.textContent = `${rate ?? "–"} fps · step ${step} · ${backend}`;
  };
  report(null);

  /** The device's pixels for each of the page's, as the canvas is laid out. */
  const deviceRatio = () => layout?.viewport.dpr ?? window.devicePixelRatio;
  /** The drawing buffer: the device's own pixels at rest, fewer while moving if need be. */
  const resolution = (ratio: number) => {
    if (!size.width || size.resolution === ratio) return;
    size.resolution = ratio;
    const share = ratio / deviceRatio();
    renderer.setSize(Math.round(size.width * share), Math.round(size.height * share), false);
  };
  const moving = () => ratioAt(step, deviceRatio());

  const draw = () => {
    // By the shelf's own light no lamp of the scene reaches the book, and only the table,
    // where it shows, would take a shadow: otherwise none is worked out.
    shadow.autoUpdate = light.evenness.value > 0 || table.mesh.visible;
    renderer.render(stage, camera);
  };

  /** Steps quality down, never up: what a device could not hold once it will not later. */
  const settle = (to: number) => {
    if (to <= step) return;
    step = to;
    if (QUALITY[step].shadow < shadow.mapSize.x) {
      shadow.mapSize.setScalar(QUALITY[step].shadow);
      shadow.map?.dispose();
      shadow.map = null;
      shadow.needsUpdate = true;
    }
    report(null);
  };

  /** The canvas over the whole window, at the device's own pixels. */
  const cover = (width: number, height: number, dpr: number) => {
    const across = Math.round(width * dpr);
    const up = Math.round(height * dpr);
    if (across !== size.width || up !== size.height) {
      size.width = across;
      size.height = up;
      size.resolution = 0;
      canvas.style.width = `${across / dpr}px`;
      canvas.style.height = `${up / dpr}px`;
    }
    return { across, up };
  };

  /** Places the camera so that the pages fall on the very pixels the flat pages cover. */
  const place = (next: Layout) => {
    layout = next;
    const { dpr } = next.viewport;
    const { across, up } = cover(next.viewport.width, next.viewport.height, dpr);
    resolution(dpr);

    const unit = next.page.width;
    const distance = up / unit / 2 / Math.tan((FOV * Math.PI) / 360);
    const spine = next.spine * dpr;
    const middle = (next.right.y + next.right.height / 2) * dpr;
    camera.aspect = across / up;
    camera.fov = FOV;
    camera.clearViewOffset();
    camera.up.copy(UP);
    camera.position.set((across / 2 - spine) / unit, (middle - up / 2) / unit, distance);
    camera.quaternion.identity();
    camera.near = distance / 2;
    camera.far = distance + 2;
    camera.updateProjectionMatrix();

    shape.gutter = (next.gutter * dpr) / unit;
    resting.forEach((mesh, side) => mesh.position.set((side === 0 ? -1 : 1) * (shape.gutter + 0.5), 0, 0));
  };

  /** The book flat open at `read`, lit by the scene, on its table. */
  const lieOpen = (read: number) => {
    const open = bookOf(kind.model, kind.depth);
    open.shape(shape.gutter, read);
    open.open(1, read);
    open.grounded(1);
    table.laid(1);
    light.evenness.value = 1;
  };

  const lay = (pages: Sides) => {
    [pages.left, pages.right].forEach((picture, side) => {
      resting[side].visible = picture !== null;
      if (picture) flat[side].sample.value = pictureOf(picture);
    });
  };

  /** The pages that are to lift with the cover, sent to the graphics card before it moves. */
  const lifting = (pictures: LeafPictures | null = null) => {
    leaves.take(pictures);
    for (const picture of Object.values(pictures ?? {})) if (picture) renderer.initTexture(pictureOf(picture));
  };

  /** Lets go of textures that no page on view, or about to be, uses. */
  const prune = () => {
    const used = new Set([
      ...kept,
      blank,
      ...[...flat, front, back].map(({ sample }) => sample.value.image as HTMLCanvasElement),
    ]);
    for (const [picture, texture] of textures) {
      if (used.has(picture)) continue;
      texture.dispose();
      textures.delete(picture);
    }
  };

  // ——— The turn ———

  let request = 0;
  let turning: {
    spec: SheetSpec;
    done: (turned: boolean) => void;
    cornerY: number;
    start: number;
    end: number;
    at: Target;
    goal: Target;
    from: Target;
    phase: "held" | "play" | "drag" | "settle" | "land";
    since: number;
    last: number;
    duration: number;
    turned: boolean;
    motion: ReturnType<typeof motionTokens>;
  } | null = null;
  const path: Target = { x: 0, y: 0 };

  const bend = () => {
    if (!turning) return;
    sheet.bend(shape, foldFor(shape, turning.cornerY, turning.at, fold));
  };

  /** Steps quality down when the last movement did not hold its frame rate. */
  const judge = () => {
    if (timed < 6) return;
    const count = Math.min(timed, times.length);
    let total = 0;
    for (let i = 0; i < count; i++) total += times[i];
    const each = total / count;
    settle(stepFor(step, each, budgetFor(window.innerWidth, true)));
    report(Math.round(1000 / each));
  };

  const land = () => {
    const ended = turning;
    if (!ended || !layout) return;
    turning = null;
    cancelAnimationFrame(request);
    request = 0;
    for (const face of sheet.faces) face.visible = false;
    lay(ended.turned ? ended.spec.after : ended.spec.before);
    // The page block is as thick on each side as it will stay.
    body?.shape(shape.gutter, ended.turned ? ended.spec.read.after : ended.spec.read.before);
    exact.value = 1;
    resolution(layout.viewport.dpr);
    draw();
    rest();
    judge();
    prune();
    ended.done(ended.turned);
  };

  const tick = (now: number) => {
    request = 0;
    const turn = turning;
    if (!turn) return;
    let travelling = true;
    // Frame times are judged as they are; motion is never let jump more than a few frames.
    const elapsed = turn.last ? now - turn.last : 0;
    if (elapsed > 0) times[timed++ % times.length] = elapsed;
    const passed = elapsed > 0 ? Math.min(64, elapsed) : 16;
    turn.last = now;
    const { handover, turnEase } = turn.motion;
    const light = handover ? passed / handover : 1;

    if (turn.phase === "play" || turn.phase === "settle") {
      const t = Math.min(1, (now - turn.since) / turn.duration);
      const eased = turnEase(t);
      if (turn.phase === "play") {
        pathAt(shape, turn.cornerY, turn.start + (turn.end - turn.start) * eased, turn.at);
      } else {
        pathAt(shape, turn.cornerY, turn.turned ? turn.end : turn.start, path);
        const toMiddle = turn.cornerY === 0 ? 1 : -1;
        const far = Math.min(1, Math.abs(path.x - turn.from.x) / shape.width);
        turn.at.x = turn.from.x + (path.x - turn.from.x) * eased;
        turn.at.y =
          turn.from.y + (path.y - turn.from.y) * eased + toMiddle * 0.1 * far * Math.sin(Math.PI * eased);
      }
      if (t >= 1) turn.phase = "land";
    } else if (turn.phase === "drag") {
      travelling = follow(turn.at, turn.goal, 1 - Math.exp(-passed / LAG));
    }

    if (turn.phase === "land") {
      exact.value = Math.min(1, exact.value + light);
      if (exact.value >= 1) return land();
    } else if (turn.phase !== "held") {
      exact.value = Math.max(0, exact.value - light);
    }
    // Whenever the page's own colours show, they show in all the device's pixels.
    resolution(exact.value > 0 ? layout!.viewport.dpr : moving());
    bend();
    draw();
    // A corner held still, its sheet already in the room's light, has nothing more to show.
    if (turn.phase === "drag" && !travelling && exact.value === 0) return rest();
    request = requestAnimationFrame(tick);
  };

  /** The loop goes on from here, whether it was running or at rest. */
  const wake = () => {
    if (!turning || request) return;
    turning.last = 0;
    request = requestAnimationFrame(tick);
  };

  const run = () => {
    cancelAnimationFrame(request);
    request = 0;
    timed = 0;
    wake();
  };

  // ——— The closed book: on the shelf, in hand, and between there and lying open ———

  const shelfPlace = newPlacement();
  const handPlace = newPlacement();
  const nowPlace = newPlacement();
  const bookMatrix = new Matrix4();
  const inverse = new Matrix4();
  const turnedBack = new Quaternion();
  const from = new Vector3();
  const to = new Vector3();
  let taken: Taken | null = null;
  /** How far out of the shelf and into the hand, 0 to 1. */
  const pulled = { t: 0 };
  /** How far from in hand to lying open, 0 to 1. */
  const unfolded = { t: 0 };
  /** What the camera is in hand, and what it is over the open book. */
  const hand = { position: new Vector3(), target: new Vector3(), up: new Vector3() };
  const flatPose = { position: new Vector3(), target: new Vector3() };
  let openView: View | null = null;
  let tween: gsap.core.Tween | null = null;
  let stilled = false;
  /** The picture that is fading out over the canvas. */
  let fading: HTMLCanvasElement | null = null;

  /** Keeps the frame on screen as a picture over the canvas, and lets it fade away. */
  const fadeOut = () => {
    const was = document.createElement("canvas");
    was.width = canvas.width;
    was.height = canvas.height;
    // Read in the same task as it was drawn, or the graphics card has taken it back.
    draw();
    was.getContext("2d")!.drawImage(canvas, 0, 0);
    fading?.remove();
    fading = was;
    was.style.cssText = `${canvas.style.cssText};position:absolute;left:0;top:0;pointer-events:none`;
    canvas.after(was);
    was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: motionTokens().reduced, fill: "forwards" }).onfinish = () => was.remove();
  };

  /** The canvas and the camera see what the room's camera sees, over the whole window. */
  const frameHand = () => {
    const { frame } = taken!;
    const dpr = window.devicePixelRatio;
    const width = window.innerWidth;
    const height = window.innerHeight;
    cover(width, height, dpr);
    camera.fov = HAND_FOV;
    camera.aspect = frame.width / frame.height;
    camera.setViewOffset(frame.width, frame.height, -frame.x, -frame.y, width, height);
  };

  /** Where the book is at `t` of the pull: out of its row, round about its spine, and near. */
  const placeAt = (t: number) => {
    const { stand, leaned, camera: room, frame } = taken!;
    const out = smooth(0, 0.34, t);
    const turn = smooth(0.26, 0.82, t);
    const near = smooth(0.3, 1, t);
    onShelf(stand, leaned * (1 - out), shelfPlace);
    shelfPlace.at.z += OUT * out;
    const closed = body!;
    inHand(room, frame, closed.wide * SCALE, BOOK.height, handPlace);
    nowPlace.at.copy(shelfPlace.at).lerp(handPlace.at, near);
    nowPlace.turned.copy(shelfPlace.turned).slerp(handPlace.turned, turn);
    return nowPlace;
  };

  /**
   * The camera and the lights as the room's are, seen from the book: the book itself stays
   * where book space has it, and the world goes round it.
   */
  const seeFrom = (place: typeof nowPlace) => {
    const room = taken!.camera;
    matrixOf(place, body!, bookMatrix);
    inverse.copy(bookMatrix).invert();
    turnedBack.copy(place.turned).invert();
    camera.position.fromArray(room.from).applyMatrix4(inverse);
    to.fromArray(room.to).applyMatrix4(inverse);
    camera.up.copy(UP).applyQuaternion(turnedBack);
    camera.lookAt(to);
    camera.near = 0.3 / SCALE;
    camera.far = 60 / SCALE;
    camera.updateProjectionMatrix();
    light.key.value.copy(SHELF_KEY).applyQuaternion(turnedBack);
    light.lampward.value.copy(LAMPWARD).applyQuaternion(turnedBack);
    light.up.value.copy(UP).applyQuaternion(turnedBack);
  };

  const drawHand = () => {
    seeFrom(placeAt(pulled.t));
    body!.open(0, readOfView());
    body!.grounded(0);
    light.evenness.value = 0;
    table.laid(0);
    draw();
  };

  const readOfView = () => openView?.read ?? 0;

  /**
   * Draws everything the stage holds, in sight or not, so that its programs are built now.
   * They are not compiled on the side (`compileAsync`): a frame drawn while a program is
   * still compiling leaves out what needs it, and the book would be handed over in pieces.
   */
  const build = () => {
    stage.traverse((object) => (object.frustumCulled = false));
    draw();
  };

  /**
   * Builds what the cover will show while the visitor names the book, so that it does not
   * stall as it starts to swing. The book as it is held is drawn over it in the same task,
   * so the open one is never seen.
   */
  const warmOpen = () => {
    const open = body!;
    const hidden = [table.mesh, ...resting, ...[sheet, ...leaves.leaves].flatMap((leaf) => leaf.faces)];
    const was = hidden.map((mesh) => mesh.visible);
    open.open(1, readOfView());
    hidden.forEach((mesh) => (mesh.visible = true));
    build();
    hidden.forEach((mesh, i) => (mesh.visible = was[i]));
    drawHand();
  };

  /**
   * How finely the book is drawn when it rests. At its place on the shelf, as finely as the
   * room draws it and no finer, or its edges would change as it passes from one to the other.
   */
  const restingRatio = () => (!layout && taken && pulled.t === 0 ? ratioAt(taken.step, deviceRatio()) : deviceRatio());

  /** The camera over the open book, kept for the way there. */
  const measureFlat = () => {
    place(openView!.layout);
    flatPose.position.copy(camera.position);
    flatPose.target.set(camera.position.x, camera.position.y, 0);
  };

  /** Where the camera is in hand, for the way to the open book to start from, or to end at. */
  const keepHand = () => {
    seeFrom(placeAt(1));
    hand.position.copy(camera.position);
    hand.up.copy(camera.up);
    // The camera's mark is the room's far wall. The same line of sight is marked as far off as
    // the book is, so that the camera that swings from it keeps the book before it.
    const closed = body!;
    hand.target.fromArray(taken!.camera.to).applyMatrix4(inverse).sub(camera.position).normalize();
    to.set(closed.spineAt + closed.wide / 2, 0, closed.middle).sub(camera.position);
    hand.target.multiplyScalar(to.dot(hand.target)).add(camera.position);
  };

  /** A frame of the way from the hand to lying open, or back. */
  const drawUnfolded = () => {
    const t = unfolded.t;
    const closed = body!;
    const rise = smooth(0.04, 0.96, t);
    closed.open(clamp01(t / 0.86), openView!.read);
    closed.grounded(smooth(0.25, 0.85, t));
    table.laid(smooth(0.08, 0.7, t));
    light.evenness.value = smooth(0.45, 1, t);
    seeFrom(placeAt(1));
    light.key.value.lerp(OPEN_KEY, rise).normalize();
    light.lampward.value.lerp(OPEN_KEY, rise).normalize();
    // The camera swings from where it saw the book in hand to straight above it, passing
    // a little to the foot of it, as one does who lays a book down before oneself.
    from.copy(hand.position).lerp(flatPose.position, rise);
    from.y -= Math.sin(Math.PI * rise) * 1.15;
    to.copy(hand.target).lerp(flatPose.target, rise);
    camera.position.copy(from);
    camera.up.copy(hand.up).lerp(UP, rise).normalize();
    camera.lookAt(to);
    camera.fov = HAND_FOV + (FOV - HAND_FOV) * rise;
    // The hand's limits still: its mark is the far wall, so none taken from it would hold the book.
    camera.near = 0.3 / SCALE;
    camera.far = 60 / SCALE;
    // The window's middle moves from the room's to its own as the camera rises.
    const { frame } = taken!;
    const [width, height] = [window.innerWidth, window.innerHeight];
    camera.aspect = (frame.width + (width - frame.width) * rise) / (frame.height + (height - frame.height) * rise);
    camera.setViewOffset(
      frame.width + (width - frame.width) * rise,
      frame.height + (height - frame.height) * rise,
      -frame.x * (1 - rise),
      -frame.y * (1 - rise),
      width,
      height,
    );
    camera.updateProjectionMatrix();

    // The first leaves lift with the cover and fall back, leaving bare what lies under them.
    const top = leaves.pose(t, shape, closed.leaves.right.position.z);
    if (top !== undefined) {
      resting[1].visible = top !== null;
      if (top) flat[1].sample.value = pictureOf(top);
    }
    draw();
  };

  const tweenTo = (
    state: { t: number },
    goal: number,
    duration: number,
    ease: (t: number) => number,
    frame: () => void,
    done: () => void,
  ) => {
    tween?.kill();
    if (stilled) {
      tween = null;
      if (duration > motionTokens().handover) fadeOut();
      state.t = goal;
      resolution(restingRatio());
      frame();
      rest();
      // After the call that asked for the movement has returned, as a tween would.
      queueMicrotask(done);
      return;
    }
    const whole = Math.abs(goal - state.t);
    let last = 0;
    timed = 0;
    tween = gsap.to(state, {
      t: goal,
      duration: (duration / 1000) * whole,
      ease,
      onUpdate: () => {
        const now = performance.now();
        if (last) times[timed++ % times.length] = now - last;
        last = now;
        resolution(moving());
        frame();
      },
      onComplete: () => {
        tween = null;
        resolution(restingRatio());
        frame();
        rest();
        judge();
        done();
      },
    });
  };

  const sheetPoint = (x: number, y: number, out: Target) => {
    const { viewport, page, spine, right } = layout!;
    out.x = ((x - spine) * viewport.dpr) / page.width;
    out.y = HEIGHT / 2 - ((y - (right.y + right.height / 2)) * viewport.dpr) / page.width;
  };

  const dress: Scene["dress"] = ({ spine, cover: front }) => {
    const textureOf = (picture: HTMLCanvasElement | null, was: Texture | null | undefined) => {
      if (!picture) return null;
      // The same picture painted again is the same texture, sent again.
      if (was && was.image === picture) {
        was.needsUpdate = true;
        return was;
      }
      was?.dispose();
      const texture = new CanvasTexture(picture);
      texture.colorSpace = SRGBColorSpace;
      texture.flipY = false;
      texture.anisotropy = renderer.getMaxAnisotropy();
      return texture;
    };
    const next = [textureOf(spine, labelled[0]), textureOf(front, labelled[1])] as const;
    labelled = [...next];
    body?.labels(next[0], next[1]);
    if (taken && !tween && unfolded.t === 0) drawHand();
  };

  return {
    backend,

    ready(model, stand) {
      if (taken) return;
      // The canvas is not shown until a book is held.
      bookOf(model, stand.thickness / SCALE);
      build();
    },

    async hold(next) {
      tween?.kill();
      tween = null;
      taken = next;
      layout = null;
      size.resolution = 0;
      size.width = 0;
      pulled.t = 0;
      unfolded.t = 0;
      openView = null;
      kind = { model: next.model, depth: next.stand.thickness / SCALE };
      settle(next.step);
      lifting();
      bookOf(kind.model, kind.depth).labels(labelled[0] ?? null, labelled[1] ?? null);
      light.night.value = next.night ? 1 : 0;
      for (const mesh of resting) mesh.visible = false;
      for (const face of sheet.faces) face.visible = false;
      frameHand();
      size.resolution = 0;
      resolution(restingRatio());
      seeFrom(placeAt(0));
      body!.open(0, 0);
      body!.grounded(0);
      light.evenness.value = 0;
      table.laid(0);
      await renderer.compileAsync(stage, camera);
      drawHand();
      rest();
    },

    dress,

    pull(done) {
      const { pullEase, pullFor } = motionTokens();
      tweenTo(pulled, 1, pullFor, pullEase, drawHand, () => {
        done();
        warmOpen();
      });
    },

    putBack(stand, done) {
      taken = { ...taken!, stand, leaned: 0 };
      const { pullEase, pullFor } = motionTokens();
      tweenTo(pulled, 0, pullFor, pullEase, drawHand, done);
    },

    opening(view, done) {
      openView = view;
      // Where the camera is now, in hand; then where it has to be, over the open book.
      keepHand();
      measureFlat();
      const closed = body!;
      closed.shape(shape.gutter, view.read);
      lay(view.pages);
      lifting(view.leaves);
      exact.value = 0;
      const { coverEase, coverFor, handover } = motionTokens();
      size.width = 0;
      cover(window.innerWidth, window.innerHeight, window.devicePixelRatio);
      size.resolution = 0;
      const eased = (t: number) => clamp01(coverEase(t));
      tweenTo(unfolded, 1, coverFor, eased, drawUnfolded, () => {
        // Arrived: the pages take their own colours, for the flat pages to take their place.
        lifting();
        place(view.layout);
        lieOpen(view.read);
        const light_ = { t: 0 };
        tweenTo(
          light_,
          1,
          handover,
          (t) => t,
          () => {
            exact.value = light_.t;
            draw();
          },
          done,
        );
      });
    },

    still(value) {
      stilled = value;
    },

    outline() {
      if (!body || !taken) return null;
      let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let corner = 0; corner < 8; corner++) {
        to.set(
          body.spineAt + (corner & 1 ? body.wide : 0),
          corner & 2 ? TOP : -TOP,
          body.middle + ((corner & 4 ? 1 : -1) * kind.depth) / 2,
        ).project(camera);
        const x = ((to.x + 1) / 2) * window.innerWidth;
        const y = ((1 - to.y) / 2) * window.innerHeight;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
      }
      return { x: left, y: top, width: right - left, height: bottom - top };
    },

    closing(view, home, done) {
      if (turning) land();
      openView = view;
      taken = home;
      keepHand();
      layout = null;
      size.resolution = 0;
      size.width = 0;
      measureFlat();
      lieOpen(view.read);
      lay(view.pages);
      lifting(view.leaves);
      const { coverEase, coverFor, handover } = motionTokens();
      const light_ = { t: 1 };
      unfolded.t = 1;
      tweenTo(
        light_,
        0,
        handover,
        (t) => t,
        () => {
          exact.value = light_.t;
          draw();
        },
        () => {
          layout = null;
          size.resolution = 0;
          const eased = (t: number) => clamp01(coverEase(t));
          tweenTo(unfolded, 0, coverFor, eased, drawUnfolded, () => {
            lifting();
            for (const mesh of resting) mesh.visible = false;
            frameHand();
            drawHand();
            done();
          });
        },
      );
    },

    finish() {
      // A movement that leads on to another is finished with it.
      for (let i = 0; i < 2 && tween; i++) tween.progress(1);
    },

    reframe(frame, roomCamera, stand) {
      if (!taken || tween) return;
      taken = { ...taken, frame, camera: roomCamera, stand };
      size.width = 0;
      layout = null;
      frameHand();
      size.resolution = 0;
      resolution(restingRatio());
      drawHand();
      rest();
    },

    show(view) {
      if (turning) land();
      openView = view;
      size.resolution = 0;
      place(view.layout);
      light.night.value = taken?.night ? 1 : 0;
      lieOpen(view.read);
      lay(view.pages);
      for (const face of sheet.faces) face.visible = false;
      exact.value = 1;
      draw();
      rest();
      prune();
    },

    prepare(pictures) {
      kept = pictures;
      for (const picture of pictures) renderer.initTexture(pictureOf(picture));
    },

    turn(spec, done) {
      if (turning) land();
      const cornerY = spec.held === "bottom" ? 0 : HEIGHT;
      const start = spec.direction === 1 ? 0 : 1;
      turning = {
        spec,
        done,
        cornerY,
        start,
        end: 1 - start,
        at: pathAt(shape, cornerY, start),
        goal: pathAt(shape, cornerY, start),
        from: { x: 0, y: 0 },
        phase: "held",
        since: 0,
        last: 0,
        duration: 0,
        turned: false,
        motion: motionTokens(),
      };
      const own = turning;
      front.sample.value = pictureOf(spec.front);
      back.sample.value = pictureOf(spec.back);
      lay(spec.under);
      for (const face of sheet.faces) face.visible = true;
      exact.value = 1;
      bend();
      draw();

      return {
        play() {
          if (turning !== own) return;
          Object.assign(own, { phase: "play", turned: true, since: performance.now(), duration: own.motion.turn });
          run();
        },
        drag(x, y) {
          if (turning !== own) return;
          sheetPoint(x, y, own.goal);
          if (own.phase !== "drag") {
            own.phase = "drag";
            run();
          } else wake();
        },
        release(velocity) {
          if (turning !== own || !layout) return;
          const flick = (velocity * layout.viewport.dpr) / layout.page.width;
          // Judged where the pointer is, not where the lagging paper has got to.
          const over = progressAt(shape, own.goal.x);
          const toward = spec.direction === 1 ? -flick : flick;
          const past = spec.direction === 1 ? over : 1 - over;
          own.turned = toward > FLICK || (past > 0.5 && toward > -FLICK);
          own.from.x = own.at.x;
          own.from.y = own.at.y;
          pathAt(shape, cornerY, own.turned ? own.end : own.start, path);
          const share = Math.abs(path.x - own.at.x) / (2 * (shape.width + shape.gutter));
          own.duration = own.motion.turn * Math.min(1, Math.max(0.3, share));
          own.since = performance.now();
          own.phase = "settle";
          run();
        },
        finish() {
          if (turning !== own) return;
          if (own.phase === "held" || own.phase === "drag") own.turned = false;
          land();
        },
      };
    },

    theme() {
      table.theme();
      light.night.value = document.documentElement.dataset.theme === "dark" ? 1 : 0;
      if (turning || tween) return;
      if (layout) draw();
      else if (taken) drawHand();
      rest();
    },

    dispose() {
      cancelAnimationFrame(request);
      tween?.kill();
      turning = null;
      rest();
      unlisten();
      body?.dispose();
      models.forEach((model) => model.dispose());
      table.dispose();
      labelled.forEach((texture) => texture?.dispose());
      leaves.dispose();
      sheet.dispose();
      plane.dispose();
      [...flat, front, back, ...sheetStrips].forEach(({ material }) => material.dispose());
      margins.forEach(({ mesh }) => mesh.material.dispose());
      textures.forEach((texture) => texture.dispose());
      textures.clear();
      fibre.dispose();
      environment.dispose();
      shadow.map?.dispose();
      renderer.dispose();
      canvas.remove();
      readout?.remove();
    },
  };
}
