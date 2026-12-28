// The sky behind both books (PRD FR-29, FR-41, FR-47, FR-48; DESIGN.md, Theme and Art
// Direction): what only a real browser can say of it.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { close, cover, dockAtRest, open, openBook, showThemes, titlePiece, withoutGraphics, write } from "./helpers";

// Firefox and WebKit run what is tagged for them (playwright.config.ts).
test.beforeEach(({ browserName }, info) => test.skip(browserName !== "chromium" && !info.tags.includes("@engines")));

/** A book that has had so many filled pages: made by the application, and then told so. */
async function filled(page: Page, count: number) {
  await page.goto("/");
  await open(page);
  await close(page);
  // Its write is over once the closed book can be read back with its figure.
  await expect(titlePiece(page)).toBeVisible();
  await page.evaluate(async (count) => {
    const database = await new Promise<IDBDatabase>((done) => {
      const asked = indexedDB.open("asterism");
      asked.onsuccess = () => done(asked.result);
    });
    await new Promise<void>((done) => {
      const change = database.transaction("books", "readwrite");
      const books = change.objectStore("books");
      const all = books.getAll();
      all.onsuccess = () => books.put({ ...all.result[0], mostFilledPages: count });
      change.oncomplete = () => done();
    });
    database.close();
    localStorage.setItem("asterism.stars", String(count));
  }, count);
  await page.reload();
}

/** The aura the styles draw: how strong the page says it is, how strongly it is seen, and how
    far its streamers reach beside the book, in the book's heights. */
const aura = (page: Page) =>
  page.evaluate(() => {
    const book = document.querySelector(".closed-book")!.getBoundingClientRect();
    const streamers = Array.from(document.querySelectorAll(".sky-aura ellipse"), (one) => one.getBoundingClientRect());
    return {
      strength: Number(document.documentElement.style.getPropertyValue("--aura")),
      seen: Number(getComputedStyle(document.querySelector(".sky-aura")!).opacity),
      streamers: streamers.length,
      reach: (book.left - Math.min(book.left, ...streamers.map((one) => one.left))) / book.height,
    };
  });

const depth = (page: Page) => page.locator('.sky-depth[data-depth="22"]');

// Without graphics the chart is the drawing, and the open book is flat, which is quicker.
test.describe("the chart as it is drawn", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(withoutGraphics);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("has the chart, in its three depths, in the page as it is served", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".sky-depth")).toHaveCount(3);
      expect(await page.locator(".sky-chart path").count()).toBeGreaterThan(20);
      // Nothing says a page was filled, so there is no aura.
      await expect(page.locator(".sky-aura")).toHaveCSS("opacity", "0");
    });
  });

  test("is headed by the name in its upper left corner, clear of the book, on a low window too", async ({ page }) => {
    await page.goto("/");
    const clear = async () => {
      const name = (await page.getByRole("heading", { level: 1, name: "Asterism" }).boundingBox())!;
      const book = (await cover(page).boundingBox())!;
      expect(name.x).toBeLessThan(40);
      expect(name.y).toBeLessThan(40);
      expect(name.x + name.width <= book.x || name.y + name.height <= book.y).toBe(true);
    };
    await clear();
    await page.setViewportSize({ width: 844, height: 390 });
    await clear();
  });

  test("is parted round each letter of the words that stand on it, so that no star turns into one", async ({ page }) => {
    // Several layers of the ground: one alone lets a bright star through.
    const parted = async (words: Locator) => {
      await expect(words).toBeVisible();
      const layers = await words.evaluate((element) => getComputedStyle(element).textShadow.split("px,").length);
      expect(layers).toBeGreaterThan(5);
    };
    await page.goto("/");
    // The line of a first visit is all that stands on it bare: every control is on a plate.
    await parted(page.locator(".joining-line"));
  });

  test("has an aura as strong as the book is full, and says how many pages were filled (FR-41)", async ({ page }) => {
    await filled(page, 1);
    await expect(page.getByText("1 filled page.")).toBeAttached();
    await expect.poll(async () => (await aura(page)).seen).toBeCloseTo(0.22, 2);
    // The streamers come with the scripts, after the styles' own light.
    await expect.poll(async () => (await aura(page)).streamers).toBeGreaterThan(0);
    const faint = await aura(page);
    await filled(page, 60);
    await expect(page.getByText("60 filled pages.")).toBeAttached();
    await expect.poll(async () => (await aura(page)).seen).toBeCloseTo(1, 2);
    // More of it, and farther out: it grows in reach as in strength.
    await expect.poll(async () => (await aura(page)).streamers).toBeGreaterThan(faint.streamers * 2);
    expect((await aura(page)).reach).toBeGreaterThan(faint.reach * 1.5);
  });

  test("has the aura of the last visit before the application's scripts run", async ({ page }) => {
    await filled(page, 14);
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.reload();
    await expect.poll(async () => (await aura(page)).strength).toBeGreaterThan(0.8);
    // It wells in, as it does on every arrival.
    await expect.poll(async () => (await aura(page)).seen).toBeGreaterThan(0.8);
  });

  test("grows the aura as the book is closed on a page more", async ({ page }, info) => {
    await page.goto("/");
    await open(page);
    // Each is let go after it is written: what stays chosen has its own controls in place of these.
    await write(page, "Sea air", 1);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Next page" }).click();
    // A window held upright shows one page, a laptop two.
    await write(page, "Salt", info.project.name === "laptop" ? 3 : 2);
    await page.keyboard.press("Escape");
    await close(page);
    await expect(page.getByText("2 filled pages.")).toBeAttached();
    await expect.poll(async () => (await aura(page)).strength).toBeGreaterThan(0.22);
    expect(await page.evaluate(() => localStorage.getItem("asterism.stars"))).toBe("2");
  });

  test("stands a bird for each filled page by day, where no canvas flies them", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
    await filled(page, 3);
    await expect(page.locator(".sky-flock > path")).toHaveCount(3);
    await expect(page.locator(".sky-flock")).toBeVisible();
  });

  test("stands as it is drawn, with no canvas and nothing to hold", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
    await expect(page.locator(".sky-canvas")).toHaveCount(0);
    await expect(depth(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Hold the sky still" })).toHaveCount(0);
  });

  test("keeps the chart's place by day, which the canvas measures itself by", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
    await page.goto("/");
    const chart = await page.locator(".sky-depth > .sky-chart").first().boundingBox();
    expect(chart?.width).toBeGreaterThan(100);
  });

  test("holds no star by day where it is drawn, and shows the clouds as a picture", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
    await page.addInitScript(withoutGraphics);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
    await expect(page.locator(".sky-depth").first()).toBeHidden();
    await expect(page.locator(".sky-clouds")).toBeVisible();
    await expect(page.locator(".sky-clouds")).toHaveCSS("background-image", /clouds\.avif/);
  });

  test("goes on behind the open book, dimmed, and what stood round the closed one is gone", async ({ page }) => {
    await page.goto("/");
    await open(page);
    const sky = page.locator(".sky");
    await expect(sky).toBeVisible();
    await expect(sky).toHaveCSS("--sky-dim", "1");
    await expect(page.locator(".sky-dim")).toHaveCSS("opacity", "1");
    await expect(page.locator(".sky-name")).toHaveCSS("opacity", "0");
    await close(page);
    await expect(openBook(page)).toHaveCount(0);
    await expect(sky).toHaveCSS("--sky-dim", "0");
    await expect(page.locator(".sky-name")).toHaveCSS("opacity", "1");
  });

  test("passes from night to day, and a press during it still counts", async ({ page }, info) => {
    test.skip(info.project.name !== "laptop", "the control stands in sight, and the change is at its longest");
    await page.goto("/");
    const theme = page.getByRole("button", { name: "Theme", exact: true });
    // The sky's own piece leaves the dock where the sky gives up, as it does with no graphics:
    // waited for, since the places of the pieces are read once and pressed later.
    await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
    await dockAtRest(page);
    await showThemes(page);
    await dockAtRest(page);
    const middle = async (of: Locator) => {
      const box = (await of.boundingBox())!;
      return [box.x + box.width / 2, box.y + box.height / 2] as const;
    };
    const modes = page.getByRole("group", { name: "Theme mode" });
    const [light, dark] = [await middle(modes.getByText("Light")), await middle(modes.getByText("Dark"))];
    await page.mouse.click(...light);
    // No sky can rise here, so the whole page gives way in one cross-fade.
    await expect(page.locator("html")).toHaveAttribute("data-turning", "fade");
    // Where the pointer is: nothing waits for the change to end.
    await page.mouse.click(...dark);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    // The dock is as it was a moment after the last choice.
    await expect(theme).toBeVisible();
    await showThemes(page);
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect(page.locator("html")).not.toHaveAttribute("data-turning");
  });

  test("gives its ground to the system's colours where they are forced", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/");
    await expect(depth(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Asterism" })).toBeVisible();
  });
});

/** A stretch of sky with nothing on it but sky: the upper right corner, at every size. */
function corner(page: Page) {
  const { width, height } = page.viewportSize()!;
  return page.screenshot({ clip: { x: width - 116, y: 16, width: 100, height: Math.round(height * 0.2) } });
}

/** Waits until the stretch no longer changes: what was on its way has arrived. */
async function atRest(page: Page) {
  await expect
    .poll(
      async () => {
        const one = await corner(page);
        await page.waitForTimeout(700);
        return (await corner(page)).equals(one);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
}

/** The canvas has taken the chart's place, and its mist is all there. */
async function living(page: Page) {
  await expect(page.locator(".sky")).toHaveAttribute("data-live", "", { timeout: 30_000 });
  await page.waitForTimeout(3500);
}

async function hold(page: Page, name: "Hold the sky still" | "Let the sky move") {
  await page.getByRole("button", { name }).click();
}

test.describe("the living sky", () => {
  // Drawn in software, as here and in CI, every frame takes its time.
  test.describe.configure({ timeout: 180_000 });

  test("takes the drawing's place and moves by itself", async ({ page }) => {
    await page.goto("/");
    await living(page);
    await expect(depth(page)).toBeHidden();
    await expect(page.locator(".sky-canvas")).toHaveCount(1);
    const before = await corner(page);
    await page.waitForTimeout(3000);
    expect((await corner(page)).equals(before)).toBe(false);
  });

  test("holds still at a press, and is still on the next visit from before the first paint", async ({ page }, info) => {
    // A touch screen is greeted by the book's sway, which software takes minutes over.
    test.skip(info.project.name !== "laptop", "drawn in software, one size is enough");
    await page.goto("/");
    await living(page);
    await hold(page, "Hold the sky still");
    // It eases to rest.
    await atRest(page);
    const rested = await corner(page);
    await page.waitForTimeout(2000);
    expect((await corner(page)).equals(rested)).toBe(true);

    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-sky-still", "");
    await page.unroute("**/_next/static/**/*.js");
    await page.reload();
    await living(page);
    await atRest(page);
    const stood = await corner(page);
    await page.waitForTimeout(2000);
    expect((await corner(page)).equals(stood)).toBe(true);
    await hold(page, "Let the sky move");
    await expect.poll(async () => (await corner(page)).equals(stood), { timeout: 60_000 }).toBe(false);
  });

  test("stands where less motion is asked for, with nothing to hold", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await living(page);
    await atRest(page);
    const stood = await corner(page);
    await page.mouse.move(10, 10);
    await page.mouse.move(300, 300);
    await page.waitForTimeout(2000);
    expect((await corner(page)).equals(stood)).toBe(true);
    await expect(page.getByRole("button", { name: "Hold the sky still" })).toHaveCount(0);
  });

  // PRD FR-48: the same sky in every engine, and where one cannot draw it, the drawing stays.
  test("is there in every engine, and a click on it does nothing else", { tag: "@engines" }, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    if (await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))) await living(page);
    else await expect(depth(page)).toBeVisible();
    // Left of the book at every size.
    await page.mouse.click(12, Math.round(page.viewportSize()!.height * 0.6));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => [document.activeElement === document.body, scrollY])).toEqual([true, 0]);
    await expect(page.getByRole("button", { name: "Draw one for me" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  // Where the processor draws, as here, the styles turn a picture of the clouds, and carry the
  // sunrise with it: the canvas lays no sky there.
  test("rises and sets over the picture of the clouds as the sun does", async ({ page }, info) => {
    test.skip(info.project.name !== "laptop", "drawn in software, one size is enough");
    await page.clock.install();
    await page.goto("/");
    await living(page);
    await showThemes(page);
    // Well ahead of the clock, which does not wait for a slow frame.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 60_000);
    const shown = () =>
      page.evaluate(() => {
        const sky = document.querySelector(".sky")!;
        return {
          sun: Number(getComputedStyle(sky.parentElement!).getPropertyValue("--sky-sun")),
          clouds: Number(getComputedStyle(sky.querySelector(".sky-clouds")!).opacity),
          ground: Number(getComputedStyle(sky, "::before").opacity),
        };
      });
    for (const mode of ["Light", "Dark"]) {
      await showThemes(page);
      await page.getByRole("group", { name: "Theme mode" }).getByText(mode).click();
      // Five frames of a sunrise; then two back, from where it stands.
      for (let frame = 0; frame < (mode === "Light" ? 5 : 2); frame++) await page.clock.fastForward(100);
      const { sun, clouds, ground } = await shown();
      expect(sun).toBeGreaterThan(0);
      expect(sun).toBeLessThan(1);
      expect(clouds).toBeCloseTo(sun, 2);
      expect(ground).toBeCloseTo(sun, 2);
    }
  });

  test("brings the picture of the clouds up out of the haze, never all at once", async ({ page }, info) => {
    test.skip(info.project.name !== "laptop", "drawn in software, one size is enough");
    await page.addInitScript(() => {
      localStorage.setItem("asterism.themeMode", "light");
      // How much of it shows the moment it is first there.
      new MutationObserver((_, observer) => {
        const clouds = document.querySelector(".sky[data-clouds] .sky-clouds");
        if (!clouds) return;
        document.documentElement.dataset.cloudsFirst = getComputedStyle(clouds).filter;
        observer.disconnect();
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-clouds"] });
    });
    await page.goto("/");
    await living(page);
    await expect(page.locator("html")).toHaveAttribute("data-clouds-first", /^opacity\(0(\.0\d*)?\)$/);
    await expect(page.locator(".sky-clouds")).toHaveCSS("filter", "none");
  });

  test("holds the picture of the clouds still with the rest of the sky", async ({ page }, info) => {
    test.skip(info.project.name !== "laptop", "drawn in software, one size is enough");
    await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
    await page.goto("/");
    await living(page);
    const clouds = page.locator(".sky-clouds");
    // It stops turning; its coming up out of the haze is not stopped half way.
    await expect(clouds).toHaveCSS("animation-play-state", "running, running");
    await hold(page, "Hold the sky still");
    await expect(clouds).toHaveCSS("animation-play-state", "running, paused");
  });

  test("goes on behind the open book", async ({ page }, info) => {
    test.skip(info.project.name !== "laptop", "drawn in software, one size is enough");
    await page.goto("/");
    await open(page);
    await expect(page.locator(".sky")).toHaveCSS("--sky-dim", "1");
    // Beside the book, clear of its controls.
    const beside = () => page.screenshot({ clip: { x: 0, y: 120, width: 140, height: 600 } });
    const before = await beside();
    await expect.poll(async () => (await beside()).equals(before), { timeout: 15_000 }).toBe(false);
  });
});
