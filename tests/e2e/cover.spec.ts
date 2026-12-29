// The joining of the stars on the cover (PRD FR-38, FR-47): by mouse, touch, and keyboard,
// taken back, and found again in gold. Nothing is drawn in 3D (scene.spec.ts is).
import { expect, test, type Locator, type Page } from "@playwright/test";
import { close, dockAtRest, joinStars, open, openBook, openButton, openPiece, star, withoutGraphics } from "./helpers";

test.describe.configure({ timeout: 120_000 });
test.beforeEach(({ page }) => page.addInitScript(withoutGraphics));

const touches = (name: string) => name !== "laptop";
const count = (page: Page) => page.locator(".joining [role=status]");
const take = (page: Page) => page.getByRole("button", { name: "Take back" });
const gold = (page: Page) => page.locator("[data-gold] .gold-star");
const laid = (page: Page) => page.locator("[data-laid] > :not(.leaving)");
const figure = (page: Page) => page.evaluate(() => localStorage.getItem("asterism.figure"));

async function middle(locator: Locator) {
  const { x, y, width, height } = (await locator.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
}

/** Comes to the page, once it can hear: the book has been read by then. */
async function arrive(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(16);
}

test("joins stars by dragging across them, and opens by the figure", async ({ page }, info) => {
  test.skip(touches(info.project.name));
  await arrive(page);
  const [first, second, third] = [await middle(star(page, 1)), await middle(star(page, 5)), await middle(star(page, 8))];
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(second.x, second.y, { steps: 8 });
  // The taut thread follows the pointer from the last star.
  await page.mouse.move(second.x - 60, second.y + 70, { steps: 4 });
  await expect(page.locator("[data-thread]")).toHaveAttribute("data-taut", "true");
  await page.mouse.move(third.x, third.y, { steps: 8 });
  await page.mouse.up();
  await expect(count(page)).toHaveText("3 stars joined.");
  await expect(laid(page)).toHaveCount(2);

  await openButton(page).click();
  await expect(openBook(page)).toHaveAttribute("data-live", "true");
  // Opened by the mouse: no ring stands round the book.
  expect(await page.evaluate(() => document.querySelectorAll(":focus-visible").length)).toBe(0);
  await close(page);
  await expect(gold(page)).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(0);
  expect(await figure(page)).toBe("[[147,113,327,195,217,505],[0,1,1,2]]");
});

test("joins stars with a finger, without scrolling, the star under it shown above it", async ({ page }, info) => {
  test.skip(!touches(info.project.name));
  await arrive(page);
  await page.touchscreen.tap((await middle(star(page, 1))).x, (await middle(star(page, 1))).y);
  await expect(count(page)).toHaveText("1 star joined.");

  const session = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  const from = await middle(star(page, 1));
  const over = await middle(star(page, 5));
  const to = await middle(star(page, 8));
  await touch("touchStart", from);
  for (const end of [over, to]) {
    const start = end === over ? from : over;
    for (let step = 1; step <= 8; step++) {
      await touch("touchMove", { x: start.x + ((end.x - start.x) * step) / 8, y: start.y + ((end.y - start.y) * step) / 8 });
    }
  }
  await expect(page.locator(".cover-loupe")).toHaveAttribute("data-held", "");
  await touch("touchEnd");
  await expect(page.locator(".cover-loupe")).not.toHaveAttribute("data-held");
  await expect(count(page)).toHaveText("3 stars joined.");
  expect(await page.evaluate(() => [scrollX, scrollY, visualViewport!.scale])).toEqual([0, 0, 1]);

  await openButton(page).tap();
  await expect(openBook(page)).toHaveAttribute("data-live", "true");
  expect(await page.evaluate(() => document.querySelectorAll(":focus-visible").length)).toBe(0);
});

// A quick stroke ends moving: taken for a fling, it would spend the next tap on stopping it.
test("opens by a tap made right after a quick stroke across the stars", async ({ page }, info) => {
  test.skip(!touches(info.project.name));
  await arrive(page);
  const session = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  const [from, over, to] = await Promise.all([1, 5, 8].map((at) => middle(star(page, at))));
  await touch("touchStart", from);
  for (const [a, b] of [[from, over], [over, to]]) {
    for (let step = 1; step <= 8; step++) {
      await touch("touchMove", { x: a.x + ((b.x - a.x) * step) / 8, y: a.y + ((b.y - a.y) * step) / 8 });
    }
  }
  await touch("touchEnd");
  await openButton(page).tap();
  await expect(openBook(page)).toHaveAttribute("data-live", "true");
});

test("is joined from the keyboard: one stop for Tab, arrows, Enter, and Backspace", async ({ page }) => {
  await arrive(page);
  await star(page, 1).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(star(page, 5)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(count(page)).toHaveText("3 stars joined.");
  await page.keyboard.press("Backspace");
  await expect(count(page)).toHaveText("2 stars joined.");
  await page.keyboard.press("Enter");
  await expect(count(page)).toHaveText("3 stars joined.");
  // Tab leaves the stars at once, for the dock, whose first piece ends the figure: its pieces
  // are reached in the order they are seen.
  await page.keyboard.press("Tab");
  await expect(openButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(take(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(openBook(page)).toHaveAttribute("data-live", "true");
  await expect(openBook(page)).toBeFocused();
});

test("takes a step back by the dock, which holds it from the first star to the last", async ({ page }) => {
  await arrive(page);
  await expect(take(page)).toHaveCount(0);
  await star(page, 1).click();
  await star(page, 5).click();
  await take(page).click();
  await expect(count(page)).toHaveText("1 star joined.");
  await take(page).click();
  await expect(take(page)).toHaveCount(0);
  await expect(count(page)).toHaveText("No star joined.");
});

// PRD FR-38; DESIGN.md, Effects: Stars that wait.
test("gives every star that waits its light and its ring with the first paint", async ({ page }) => {
  // With the built scripts held back only the styles and the script of the first paint are there.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".cover-wait")).toHaveCount(16);
  const ring = () => page.locator(".cover-wait-ring").first().evaluate((e) => getComputedStyle(e, "::before").animationName);
  expect(await ring()).toBe("ripple, ripple-fade");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await ring()).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Held with the sky, and where there is no moving sky, so no control that could hold them.
  for (const [name, value] of [
    ["data-sky-still", ""],
    ["data-sky", "none"],
  ]) {
    await page.evaluate(([n, v]) => document.documentElement.setAttribute(n, v), [name, value]);
    expect(await ring(), name).toBe("none");
    await page.evaluate((n) => document.documentElement.removeAttribute(n), name);
    expect(await ring(), name).toBe("ripple, ripple-fade");
  }
});

test("holds the lights at half once the book may be opened, and they go with the gold", async ({ page }) => {
  await arrive(page);
  const lights = page.locator(".cover-waits");
  await expect(lights).toHaveCSS("opacity", "1");
  for (const n of [1, 5, 8]) await star(page, n).click();
  await expect(lights).toHaveCSS("opacity", "0.5");
  await open(page);
  await close(page);
  await expect(lights).toBeHidden();
});

test("leaves nothing holding the lines once they lie", async ({ page }) => {
  await arrive(page);
  for (const n of [1, 5, 8]) await star(page, n).click();
  await expect(laid(page)).toHaveCount(2);
  // An animation that holds its last frame on a line has the whole layer of the stars painted
  // dim, until something else paints it again: and then the figure flashes brighter.
  const held = () =>
    page.evaluate(
      () => document.getAnimations().filter((one) => (one.effect as KeyframeEffect | null)?.target?.closest("[data-laid]")).length,
    );
  await expect.poll(held).toBe(0);
});

test("holds its controls still while stars are joined and taken back", async ({ page }, info) => {
  await arrive(page);
  // With no graphics the sky gives up, and its piece leaves the dock: waited for, as that
  // is no doing of the stars'.
  await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
  await star(page, 1).click();
  await dockAtRest(page);
  const at = async () => (await take(page).boundingBox())!;
  const first = await at();
  await star(page, 5).click();
  expect(await at()).toEqual(first);
  // The third star brings "Open" into the dock before it, which widens about its middle
  // (DESIGN.md, The dock): the button gives way, and stays under a pointer that was at its
  // middle, so that a second press there takes back again and opens nothing. A phone's plate is
  // as wide as the window whatever it holds, and there "Open" takes the first place.
  await star(page, 8).click();
  await expect(openButton(page)).toBeVisible();
  await dockAtRest(page);
  if (info.project.name !== "phone") {
    const under = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.textContent,
      [first.x + first.width / 2, first.y + first.height / 2],
    );
    expect(under).toBe("Take back");
  }
  await take(page).click();
  await take(page).click();
  await expect(count(page)).toHaveText("1 star joined.");
  await dockAtRest(page);
  expect(await at()).toEqual(first);
});

for (const calm of [false, true]) {
  const how = calm ? "that stands still where motion is to be reduced" : "from between its pages";
  test(`waits for a slow opening with light ${how}, and with no line round the book`, async ({ page }) => {
    if (calm) await page.emulateMedia({ reducedMotion: "reduce" });
    await arrive(page);
    await joinStars(page);
    await openButton(page).click();
    await expect(openBook(page)).toHaveAttribute("data-live", "true");
    await close(page);
    // Come back to with its gold, the open book is fetched only when it is asked for.
    await page.reload({ waitUntil: "networkidle" });
    let release = () => {};
    const held = new Promise<void>((go) => (release = go));
    await page.route("**/_next/static/**/*.js", async (route) => {
      await held;
      await route.continue();
    });
    const opener = page.locator(".cover-open");
    await opener.click();
    await expect(opener).toHaveAttribute("aria-busy", "true");
    expect(await opener.evaluate((button) => getComputedStyle(button, "::before").content)).toBe("none");
    const light = page.locator(".closed-book > .cover-seep");
    await expect(light).toHaveCSS("background-image", /seep\.avif/);
    const lit = () => light.evaluate((element) => Number(getComputedStyle(element).opacity));
    await expect.poll(lit).toBeGreaterThan(0.3);
    const moving = () => light.evaluate((element) => element.getAnimations().some((running) => running.playState === "running"));
    if (calm) await expect.poll(moving).toBe(false);
    else expect(await moving()).toBe(true);
    release();
    await expect(openBook(page)).toHaveAttribute("data-live", "true");
    await expect(page.locator(".cover-seep-out")).toHaveCount(0);
  });
}

test("keeps the figure when the window changes its size in the middle of it", async ({ page }) => {
  await arrive(page);
  await star(page, 1).click();
  await star(page, 5).click();
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await star(page, 8).click();
  await expect(count(page)).toHaveText("3 stars joined.");
  await expect(laid(page)).toHaveCount(2);
});

test("is found in gold after a reload, painted before the application's scripts run", async ({ page }) => {
  await arrive(page);
  await open(page);
  await close(page);
  const stars = await gold(page).count();
  expect(stars).toBe(3);

  await page.reload();
  await expect(openButton(page)).toBeVisible();
  await expect(openPiece(page)).toBeVisible();
  await expect(gold(page)).toHaveCount(stars);

  // With the built scripts held back only the script of the first paint has run.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-figure", "gold");
  await expect(gold(page)).toHaveCount(stars);
  await expect(page.locator(".cover-waits")).toBeHidden();
  await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(0);
  await expect(page.getByText("Join the stars to open it.")).toBeHidden();
});

for (const hostile of ['<img src=x onerror="window.injected=1">', '[[1,2,3,4,5,6],[0,"<script>"]]', "[".repeat(50_000)]) {
  test(`shows the unlit stars for a kept figure that is ${hostile.slice(0, 24)}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem("asterism.figure", value), hostile);
    await arrive(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-figure");
    await expect(gold(page)).toHaveCount(0);
    expect(await page.evaluate(() => "injected" in window)).toBe(false);
    expect(errors).toEqual([]);
    await joinStars(page);
  });
}

test("only cross-fades the stars when less motion is asked for", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await arrive(page);
  const paces = await page.locator(".cover-star use").evaluateAll((uses) => [
    ...new Set(uses.map((use) => getComputedStyle(use).transitionDuration)),
  ]);
  expect(paces).toEqual(["0.15s"]);
});

// The leather is darker than the sky by day too, so the day's dark focus ring would be lost on it.
for (const mode of ["light", "dark"]) {
  test(`shows where the keyboard stands on the leather in ${mode} mode`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem("asterism.themeMode", chosen), mode);
    await arrive(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    await star(page, 1).focus();
    await page.keyboard.press("ArrowRight");
    const contrast = await page.locator(".cover-button:focus-visible").evaluate((button) => {
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const luminance = (colour: string) => {
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, at) => sum + v * [0.2126, 0.7152, 0.0722][at], 0);
      };
      const ring = luminance(getComputedStyle(button).outlineColor);
      const leather = luminance(getComputedStyle(document.documentElement).getPropertyValue("--cover-leather"));
      return (Math.max(ring, leather) + 0.05) / (Math.min(ring, leather) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(3);
  });
}
