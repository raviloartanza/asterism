// Drawing as a visitor does it (PRD FR-15; DESIGN.md, Drawing): the hand's path, which the
// unit tests have none of. A mouse, a finger, and a stylus on flat pages, what stays after a
// reload, and the dock's tools in every window.
import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { open, withoutGraphics } from "./helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ contextOptions: { reducedMotion: "reduce" } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page);
});

const dock = (page: Page) => page.getByRole("toolbar", { name: "Tools" });
const piece = (page: Page, name: string) => dock(page).getByRole("button", { name, exact: true });
/** The first page, while Draw is in use. */
const sheet = (page: Page) => page.getByRole("group", { name: "Page 1", exact: true });
const drawing = (page: Page) => page.getByRole("group", { name: "Drawing", exact: true });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Drawing" });

/** A place on the page, in shares of its width and height. */
type Place = [number, number];

async function places(page: Locator, points: Place[]) {
  const box = (await page.boundingBox())!;
  return points.map(([x, y]) => [box.x + x * box.width, box.y + y * box.height] as const);
}

/** A stroke of the mouse through the places. */
async function stroke(page: Page, ...points: Place[]) {
  const [first, ...rest] = await places(sheet(page), points);
  await page.mouse.move(...first);
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(...point, { steps: 8 });
  await page.mouse.up();
}

/** How much of the drawings' own canvases is painted, over every page in view. */
const ink = (page: Page) =>
  page.evaluate(() => {
    let painted = 0;
    for (const canvas of document.querySelectorAll<HTMLCanvasElement>("section[data-page] canvas[data-sheet]")) {
      if (!canvas.width || !canvas.height) continue;
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      for (let at = 3; at < data.length; at += 4) if (data[at] > 128) painted++;
    }
    return painted;
  });

test("draws by mouse, and keeps the drawing through a reload", async ({ page }) => {
  await piece(page, "Draw").click();
  await stroke(page, [0.2, 0.2], [0.5, 0.25], [0.8, 0.2]);
  await piece(page, "Marker").click();
  await stroke(page, [0.2, 0.4], [0.8, 0.4]);
  await piece(page, "Gold").click();
  await stroke(page, [0.3, 0.6], [0.7, 0.65]);
  await piece(page, "Done").click();

  await expect(drawing(page)).toBeFocused();
  await expect(bar(page)).toBeVisible();
  const painted = await ink(page);
  expect(painted).toBeGreaterThan(500);
  await expect(page.locator(".save-status")).toHaveText("Saved");

  await page.reload();
  await open(page);
  await expect(drawing(page)).toHaveCount(1);
  // The same strokes, painted anew: not a pixel more or less than a rounding at their edges.
  await expect.poll(async () => Math.abs((await ink(page)) - painted)).toBeLessThan(painted * 0.02);
  // The tool in use was kept as well.
  await piece(page, "Draw").click();
  await expect(piece(page, "Gold")).toHaveAttribute("aria-pressed", "true");
});

test("takes with the eraser only where it passes, and gives back stroke by stroke", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  await piece(page, "Draw").click();
  await piece(page, "Marker").click();
  await stroke(page, [0.2, 0.3], [0.8, 0.3]);
  await expect.poll(() => ink(page)).toBeGreaterThan(0);
  const one = await ink(page);
  await stroke(page, [0.2, 0.6], [0.8, 0.6]);
  const two = await ink(page);
  expect(two).toBeGreaterThan(one * 1.8);

  await piece(page, "Eraser").click();
  await stroke(page, [0.5, 0.2], [0.5, 0.4]);
  const erased = await ink(page);
  expect(erased).toBeLessThan(two);
  expect(erased).toBeGreaterThan(two * 0.7);

  await page.keyboard.press("Control+z");
  await expect.poll(() => ink(page)).toBe(two);
  await page.keyboard.press("Control+z");
  await expect.poll(() => ink(page)).toBe(one);
  await page.keyboard.press("Control+z");
  await expect.poll(() => ink(page)).toBe(0);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => ink(page)).toBe(one);
});

test("is selected by its strokes, not by the empty room between them", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  await piece(page, "Draw").click();
  // A corner, with room inside its frame that no stroke crosses.
  await stroke(page, [0.2, 0.2], [0.2, 0.6], [0.7, 0.6]);
  await piece(page, "Done").click();
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveCount(0);

  const first = page.getByRole("group", { name: /^Page 1\./ });
  const [[emptyX, emptyY], [lineX, lineY]] = await places(first, [
    [0.55, 0.35],
    [0.2, 0.4],
  ]);
  await page.mouse.click(emptyX, emptyY);
  await expect(bar(page)).toHaveCount(0);
  await page.mouse.click(lineX, lineY);
  await expect(bar(page)).toBeVisible();

  // A double click takes Draw up again, in the same drawing.
  await page.mouse.dblclick(lineX, lineY);
  await expect(piece(page, "Done")).toBeVisible();
  await stroke(page, [0.3, 0.3], [0.5, 0.3]);
  await piece(page, "Done").click();
  await expect(drawing(page)).toHaveCount(1);
});

/** One place of a finger, as the browser is told of it. */
const finger = (id: number, [x, y]: readonly [number, number]) => ({ id, x, y });
const touch = (session: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", ...points: ReturnType<typeof finger>[]) =>
  session.send("Input.dispatchTouchEvent", { type, touchPoints: points });

async function swipe(session: CDPSession, page: Page, ...points: Place[]) {
  const [first, ...rest] = await places(sheet(page), points);
  await touch(session, "touchStart", finger(0, first));
  for (const point of rest) await touch(session, "touchMove", finger(0, point));
  await touch(session, "touchEnd");
}

test("draws under a finger, and a second finger takes back the stroke just begun", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  const session = await page.context().newCDPSession(page);
  await piece(page, "Draw").click();
  const [a, b, c] = await places(sheet(page), [
    [0.2, 0.3],
    [0.4, 0.3],
    [0.6, 0.6],
  ]);
  await touch(session, "touchStart", finger(0, a));
  await touch(session, "touchMove", finger(0, b));
  await touch(session, "touchStart", finger(0, b), finger(1, c));
  await touch(session, "touchMove", finger(0, a), finger(1, c));
  await touch(session, "touchEnd");
  expect(await ink(page)).toBe(0);

  await swipe(session, page, [0.2, 0.5], [0.5, 0.52], [0.8, 0.5]);
  await expect.poll(() => ink(page)).toBeGreaterThan(0);
});

test("draws with a stylus, and from its first touch not with the hand", async ({ page }, info) => {
  test.skip(info.project.name !== "tablet");
  const session = await page.context().newCDPSession(page);
  await piece(page, "Draw").click();
  const [from, to] = await places(sheet(page), [
    [0.2, 0.3],
    [0.7, 0.35],
  ]);
  const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", [x, y]: readonly [number, number], force: number) =>
    session.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      force,
      pointerType: "pen",
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      clickCount: 1,
    });
  await pen("mousePressed", from, 0.3);
  await pen("mouseMoved", to, 0.8);
  await pen("mouseReleased", to, 0);
  await expect.poll(() => ink(page)).toBeGreaterThan(0);
  const penned = await ink(page);

  await swipe(session, page, [0.2, 0.6], [0.8, 0.6]);
  await page.waitForTimeout(200);
  expect(await ink(page)).toBe(penned);

  // After "Done" and taken up again, the hand draws.
  await piece(page, "Done").click();
  await piece(page, "Draw").click();
  await swipe(session, page, [0.2, 0.7], [0.8, 0.7]);
  await expect.poll(() => ink(page)).toBeGreaterThan(penned);
});

// A phone upright and lying down, a tablet, and a laptop: the dock with the drawing tools.
const WINDOWS = [
  [320, 568],
  [360, 780],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1440, 900],
] as const;

test("holds every tool and Done in sight, in a dock no higher than before", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  const plate = () => page.locator(".dock").evaluate((dock) => dock.getBoundingClientRect().height);
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await expect(piece(page, "Draw")).toBeVisible();
    await page.waitForTimeout(300);
    const before = await plate();
    await piece(page, "Draw").click();
    for (const name of ["Pen", "Marker", "Gold", "Eraser", "Width", "Done"]) {
      const box = (await piece(page, name).boundingBox())!;
      const at = `${name} at ${width}x${height}`;
      // A piece of the dock is 40 px under a pointer (DESIGN.md, Layout and Spacing: sizes).
      expect(box.width, at).toBeGreaterThanOrEqual(39.5);
      expect(box.height, at).toBeGreaterThanOrEqual(39.5);
      expect(box.x, at).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, at).toBeLessThanOrEqual(width);
      expect(box.y + box.height, at).toBeLessThanOrEqual(height);
    }
    expect(await plate(), `${width}x${height}`).toBeLessThanOrEqual(before + 0.5);
    await piece(page, "Done").click();
  }
});

/** The pixels of a part of the screen, the pointer out of the way; read on a page of no policy. */
async function pixels(page: Page, tool: Page, clip: { x: number; y: number; width: number; height: number }) {
  await page.mouse.move(1, 1);
  const shot = (await page.screenshot({ clip })).toString("base64");
  return tool.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    return Array.from(context.getImageData(0, 0, image.width, image.height).data);
  }, shot);
}

test("lays foil over foil as one leaf, with no edge of one line across another", async ({ page, context }, info) => {
  test.skip(info.project.name !== "laptop");
  await piece(page, "Draw").click();
  await piece(page, "Gold").click();
  await piece(page, "Width").click();
  await page.getByRole("slider", { name: "Width" }).press("End");
  await page.keyboard.press("Escape");
  await stroke(page, [0.25, 0.5], [0.75, 0.5]);

  // Inside the line across, where the edge of a line up the page will run.
  const box = (await sheet(page).boundingBox())!;
  const half = (box.width / 1080) * 16;
  const clip = { x: Math.round(box.x + box.width * 0.5 + half - 4), y: Math.round(box.y + box.height * 0.5) - 3, width: 8, height: 6 };
  const tool = await context.newPage();
  await page.bringToFront();
  const before = await pixels(page, tool, clip);
  await stroke(page, [0.5, 0.35], [0.5, 0.65]);
  const after = await pixels(page, tool, clip);
  const apart = before.reduce((sum, value, at) => sum + Math.abs(value - after[at]), 0) / before.length;
  console.log(`foil over foil: ${apart.toFixed(1)} apart`);
  expect(apart).toBeLessThan(5);
});

test("sets a width by the keyboard, with the whole ring round the slider in sight", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  await piece(page, "Draw").press("Enter");
  await expect(piece(page, "Pen")).toBeFocused();
  await piece(page, "Width").press("Enter");
  const slider = page.getByRole("slider", { name: "Width" });
  await expect(slider).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("9");
  // The plate's body scrolls what does not fit, and would cut a ring that reaches past it.
  const [inner, body] = await Promise.all([slider.boundingBox(), page.locator(".bar-plate-body").boundingBox()]);
  expect(inner!.x - body!.x).toBeGreaterThanOrEqual(4);
  expect(body!.x + body!.width - inner!.x - inner!.width).toBeGreaterThanOrEqual(4);
  expect(body!.y + body!.height - inner!.y - inner!.height).toBeGreaterThanOrEqual(4);
});

test("shows the way to any colour, under the inks", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  await piece(page, "Draw").click();
  await piece(page, "Colour: The paper’s own ink").click();
  const more = page.getByRole("button", { name: "More colours" });
  const box = await more.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(43.5);
  await more.click();
  await expect(page.getByRole("complementary").getByRole("region", { name: "Line" })).toBeVisible();
});

test("holds the whole dock in sight beside a panel in a window too low for the bottom", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  const section = (name: string) => page.getByRole("toolbar", { name: "Sections" }).getByRole("button", { name, exact: true });
  for (const [width, height] of [[844, 390], [932, 430]]) {
    await page.setViewportSize({ width, height });
    const inside = async (...names: string[]) => {
      for (const name of names) {
        const box = (await piece(page, name).boundingBox())!;
        const at = `${name} at ${width}x${height}`;
        expect(box.x + box.width, at).toBeLessThanOrEqual(width);
        expect(box.y + box.height, at).toBeLessThanOrEqual(height);
        expect(box.y, at).toBeGreaterThanOrEqual(0);
      }
      // The plate under them too: nothing of the dock reaches past the window.
      const dockBox = (await dock(page).boundingBox())!;
      expect(dockBox.x + dockBox.width, `dock at ${width}x${height}`).toBeLessThanOrEqual(width);
    };
    await section("Paper").click();
    await expect(page.getByRole("complementary")).toBeVisible();
    await inside("Write", "Draw", "Next page");
    await piece(page, "Draw").click();
    await piece(page, "Colour: The paper’s own ink").click();
    await page.getByRole("button", { name: "More colours" }).click();
    await expect(page.getByRole("complementary", { name: "Drawing" })).toBeVisible();
    await inside("Pen", "Colour: The paper’s own ink", "Next page", "Done");
    await piece(page, "Done").click();
    // The panel stays until it is folded.
    await page.getByRole("button", { name: /^Close (drawing|properties)$/ }).click();
    await expect(page.getByRole("complementary")).toHaveCount(0);
  }
});

test("keeps the panel beside the upright dock in a narrow window lying down", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop");
  for (const [width, height] of [[667, 375], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await piece(page, "Draw").click();
    await piece(page, "Colour: The paper’s own ink").click();
    await page.getByRole("button", { name: "More colours" }).click();
    const panel = page.getByRole("complementary", { name: "Drawing" });
    await expect(panel).toBeVisible();
    await expect
      .poll(async () => (await dock(page).boundingBox())!.x + (await dock(page).boundingBox())!.width - (await panel.boundingBox())!.x, {
        message: `${width}x${height}`,
      })
      .toBeLessThanOrEqual(0.5);
    await piece(page, "Done").click();
    await page.getByRole("button", { name: /^Close (drawing|properties)$/ }).click();
    await expect(page.getByRole("complementary")).toHaveCount(0);
  }
});
