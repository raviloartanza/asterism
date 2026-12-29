// The opening as one unbroken movement (DESIGN.md, Effects: Cover open), at the size of a phone,
// where one page fills the window. Once.
import { expect, test, type Page } from "@playwright/test";
import { openButton, star } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
test.beforeEach(({}, info) => test.skip(info.project.name !== "laptop"));
// Every frame is drawn in software, and most of them are looked at.
test.describe.configure({ timeout: 420_000 });

/** One frame of the page's clock. */
const FRAME = 16;
/** The first frame looked at: the cover is in the air, a little past a third of its way. */
const FROM = 92;
/** By this one its edge has swept out of the upper left, which is a large step by rights. */
const SWUNG = FROM + 12;
/** By this frame the cover's inside faces the eye, and what is printed on it is seen. */
const FACE = 108;
/** By this frame the cover is well over and the right page is in full view. */
const LAID = 120;
/** By this frame the fold is coming out from under the cover. */
const BARED = 104;
/** The fold from then on: paper and thread, and nothing of the blue leather. */
const AT_FOLD = { x: 54, y: 262, width: 22, height: 188 };
/** A part of the cover's inside at FACE, clear of the faded edge of the window. */
const INSIDE = { x: 28, y: 220, width: 30, height: 240 };
/** Where the endpaper on the left meets the page, from the cover's landing to the rest. */
const FOLD = { x: 18, y: 262, width: 42, height: 198 };
/** A part of the right page that nothing is written on, in CSS pixels. */
const BARE = { x: 200, y: 420, width: 110, height: 100 };
/** The part of the shut cover its stars are pressed into, clear of the spine and the clasp. The
    shut book stands in the middle of the window, its top about 230 down. */
const FIGURE = { x: 90, y: 251, width: 200, height: 200 };
/** The shut book's spine, left of its front board. */
const SPINE = { x: 60, y: 341, width: 20, height: 200 };
/** Bare leather low on the shut cover, where the clasp's lamp would fall. */
const LEATHER = { x: 120, y: 461, width: 170, height: 150 };
/** The upper left of the open book: its board, its spine, and what lies before its place. */
const UPPER_LEFT = { x: 0, y: 120, width: 80, height: 200 };

type Box = typeof BARE;

const moving = (page: Page) => page.evaluate(() => document.querySelector('.open-book[data-moving="true"]') !== null);

/** The mean difference of two pictures within a box, and the share of its pixels far off. */
async function difference(page: Page, a: Buffer, b: Buffer, box: Box | null) {
  return page.evaluate(
    async ({ shots, box }) => {
      const [x, y] = await Promise.all(
        shots.map(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const part = box ?? { x: 0, y: 0, width: image.width, height: image.height };
          const canvas = new OffscreenCanvas(part.width, part.height);
          const context = canvas.getContext("2d")!;
          context.drawImage(image, -part.x, -part.y);
          return context.getImageData(0, 0, part.width, part.height).data;
        }),
      );
      let sum = 0;
      let far = 0;
      for (let at = 0; at < x.length; at += 4) {
        let most = 0;
        for (let channel = 0; channel < 3; channel++) {
          const off = Math.abs(x[at + channel] - y[at + channel]);
          sum += off;
          most = Math.max(most, off);
        }
        if (most > 24) far++;
      }
      return { mean: sum / ((3 * x.length) / 4), far: far / (x.length / 4) };
    },
    { shots: [a.toString("base64"), b.toString("base64")], box },
  );
}

/** The share of a box's pixels that stand out from the one two to their right: print has many. */
async function printed(page: Page, shot: Buffer, box: Box) {
  return page.evaluate(
    async ({ data, box }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(box.width, box.height).getContext("2d")!;
      context.drawImage(image, -box.x, -box.y);
      const pixels = context.getImageData(0, 0, box.width, box.height).data;
      const light = (at: number) => 0.3 * pixels[at] + 0.6 * pixels[at + 1] + 0.1 * pixels[at + 2];
      let edges = 0;
      for (let y = 0; y < box.height; y++)
        for (let x = 0; x < box.width - 2; x++) if (Math.abs(light(4 * (y * box.width + x)) - light(4 * (y * box.width + x + 2))) > 8) edges++;
      return edges / (box.height * (box.width - 2));
    },
    { data: shot.toString("base64"), box },
  );
}

/** The share of a box's pixels that are dark, as the leather of the spine is and no paper is. */
async function dark(page: Page, shot: Buffer, box: Box) {
  return page.evaluate(
    async ({ data, box }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(box.width, box.height).getContext("2d")!;
      context.drawImage(image, -box.x, -box.y);
      const pixels = context.getImageData(0, 0, box.width, box.height).data;
      let count = 0;
      for (let at = 0; at < pixels.length; at += 4) if (0.3 * pixels[at] + 0.6 * pixels[at + 1] + 0.1 * pixels[at + 2] < 90) count++;
      return count / (pixels.length / 4);
    },
    { data: shot.toString("base64"), box },
  );
}

/** The share of a box's pixels that are the dark blue of the leather. */
async function navy(page: Page, shot: Buffer, box: Box) {
  return page.evaluate(
    async ({ data, box }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(box.width, box.height).getContext("2d")!;
      context.drawImage(image, -box.x, -box.y);
      const pixels = context.getImageData(0, 0, box.width, box.height).data;
      let count = 0;
      for (let at = 0; at < pixels.length; at += 4) {
        const light = 0.3 * pixels[at] + 0.6 * pixels[at + 1] + 0.1 * pixels[at + 2];
        if (light < 90 && pixels[at + 2] - pixels[at] > 12) count++;
      }
      return count / (pixels.length / 4);
    },
    { data: shot.toString("base64"), box },
  );
}

/** A step much larger than the ones beside it: something jumped. */
const spike = (steps: number[]) => Math.max(...steps.slice(1, -1).map((step, at) => step - Math.max(steps[at], steps[at + 2])));

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("opens as one book: nothing jumps, the pages lie still, and no second book is left", async ({ page }) => {
    await page.clock.install();
    // The sky is held still: the book is what is looked at, and a sky that moves under it changes
    // every pixel round it. Held still, no wave goes out over it either, so the book does not hold
    // for one, and the frames below are the moments they were made for (opening.test.ts has the
    // movement after a hold).
    await page.addInitScript(() => localStorage.setItem("asterism.skyStill", "1"));
    await page.goto("/", { waitUntil: "networkidle" });
    // Three stars joined by hand, not a figure drawn on request: that one is another at each
    // run, and the rays of each of its stars add to what is read in FIGURE below. These three
    // read under 0.008; a figure that goes at a stroke reads 0.03.
    await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(16);
    for (const n of [1, 5, 8]) await star(page, n).tap();
    await expect(page.locator(".joining [role=status]")).toHaveText("3 stars joined.");
    // What the closed book looks like to the eye in the very task in which the movement is over.
    await page.evaluate(() => {
      const stage = document.querySelector("main")!;
      new MutationObserver(() => {
        if (stage.hasAttribute("data-moving")) return;
        const style = getComputedStyle(stage.querySelector(".closed-book")!);
        document.body.dataset.left = style.visibility === "hidden" || style.opacity === "0" ? "none" : "a second book";
      }).observe(stage, { attributes: true, attributeFilter: ["data-moving"] });
    });
    // The 3D book stands behind the drawing.
    await page.locator(".closed-book[data-scene]").waitFor({ timeout: 180_000 });
    // The pointer is on the button at the press: the ring and the light that go with it over a
    // star are gone by then. The styles' own transitions take real time to do it.
    await openButton(page).hover();
    await page.waitForTimeout(1000);
    // Far enough ahead to be still ahead when it arrives, on a machine drawing in software.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5000);
    const shut = await page.screenshot();
    // The styles' own transitions run on real time, which the faked clock does not hold: they
    // are held here, so that the first frame is seen as the eye gets it.
    const styles = await page.context().newCDPSession(page);
    await styles.send("Animation.enable");
    await styles.send("Animation.setPlaybackRate", { playbackRate: 0.0001 });
    await openButton(page).click();
    // What the movement is played with takes real time to come, and the page's own to run.
    await expect(async () => {
      await page.clock.runFor(FRAME);
      expect(await moving(page)).toBe(true);
    }).toPass({ intervals: [30], timeout: 180_000 });

    const first = await page.screenshot();
    const spine = (await difference(page, shut, first, SPINE)).far;
    const figure = (await difference(page, shut, first, FIGURE)).far;
    await styles.send("Animation.setPlaybackRate", { playbackRate: 1 });

    // To the first frame looked at. Every frame on the way is drawn: a clock that leaps would
    // leave the movement behind, which lets no one frame stand for more than a second.
    await page.clock.runFor(FRAME * FROM);
    const whole: number[] = [];
    const corner: number[] = [];
    let before = await page.screenshot();
    let laid = before;
    let face = before;
    let channel = 0;
    let leather = 0;
    for (let frame = FROM + 1; ; frame++) {
      await page.clock.runFor(FRAME);
      if (!(await moving(page))) break;
      const now = await page.screenshot();
      whole.push((await difference(page, before, now, null)).mean);
      if (frame > SWUNG) corner.push((await difference(page, before, now, UPPER_LEFT)).mean);
      if (frame === FACE) face = now;
      if (frame === LAID) laid = now;
      if (frame >= LAID) channel = Math.max(channel, await dark(page, now, FOLD));
      if (frame >= BARED) leather = Math.max(leather, await navy(page, now, AT_FOLD));
      before = now;
      expect(frame, "the movement ends").toBeLessThan(400);
    }
    const rest = await page.screenshot();
    const bare = await difference(page, laid, rest, BARE);
    const hand = await difference(page, before, rest, FOLD);
    const found = JSON.stringify({ spine, figure, whole: spike(whole), corner: spike(corner), bare: bare.far, channel, leather, hand: hand.far, frames: whole.length });

    // The first frame is the shut book as it stood: nothing of the open one shows round it. The
    // spine's highlight, a pixel wide, is sampled anew by the movement's camera.
    expect(spine, found).toBeLessThan(0.03);
    // Nor does what was drawn on the leather go at a stroke: the figure and the stars cross over.
    expect(figure, found).toBeLessThan(0.01);

    // No part of the book takes another's place.
    expect(spike(whole), found).toBeLessThan(1.5);
    expect(spike(corner), found).toBeLessThan(2.5);
    // The first place in the book has nothing before it: the chart on the cover's inside is seen.
    expect(await printed(page, face, INSIDE), found).toBeGreaterThan(0.1);
    // Paper runs from the cover's inside to the page: no channel of leather opens and shuts there,
    expect(channel, found).toBeLessThan(0.02);
    // and nothing of the shut spine, its raised bands least of all, comes up through it.
    expect(leather, found).toBeLessThan(0.001);
    // Nor does anything there move as the movement hands over to the book at rest.
    expect(hand.far, found).toBeLessThan(0.01);
    // Nothing lifts off the right page.
    expect(bare.far, found).toBeLessThan(0.01);
    // And the closed book is not seen behind the open one.
    await expect(page.locator("body")).toHaveAttribute("data-left", "none");
  });
});

// A mouse, not a finger: under a finger the shut book sways by itself, and no two pictures of it
// could be compared.
test("leaves the shut book as it was when the movement is made ready unseen", async ({ page }) => {
  // What is made ready shows only in how much the book's canvas has been drawn on. The test's
  // clock is not used here: under it the fault this looks for does not show.
  await page.addInitScript(() => {
    const seen = window as unknown as { __draws: number };
    seen.__draws = 0;
    const proto = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const real = proto[name];
      proto[name] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
        if ((this.canvas as HTMLCanvasElement).className !== "sky-canvas") seen.__draws++;
        return real.apply(this, args);
      };
    }
  });
  const draws = () => page.evaluate(() => (window as unknown as { __draws: number }).__draws);
  const stands = () => page.locator(".closed-book[data-scene]").waitFor({ timeout: 180_000 });

  // Where less motion is asked for nothing is made ready: the shut book as it is drawn.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await stands();
  await page.waitForTimeout(3000);
  const drawn = await draws();
  const kept = await page.screenshot();

  // Elsewhere the movement is built, and frames of it are drawn and drawn over.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await stands();
  await page.keyboard.press("Shift");
  await expect.poll(draws, { timeout: 180_000, message: "the movement is made ready" }).toBeGreaterThan(drawn + 150);
  await page.waitForTimeout(3000);
  expect((await difference(page, kept, await page.screenshot(), LEATHER)).mean).toBeLessThan(3);
});
