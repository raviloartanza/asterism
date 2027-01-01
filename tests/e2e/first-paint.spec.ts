// What whoever arrives sees (PRD FR-01): the closed book, at once.
import { expect, test, type Locator } from "@playwright/test";
import { cover, dockAtRest, joinStars, openButton, openPiece, showThemes, star, withoutGraphics, writeTitle } from "./helpers";

const box = async (locator: Locator) => (await locator.boundingBox())!;

/** The closed book's picture shows this far below its cover, as a share of the cover's width. */
const TAIL = 0.0373;

test("the first paint shows the closed book, and says what this is", async ({ page }, info) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Asterism | Digital Scrapbook");
  await expect(page.getByRole("heading", { level: 1, name: "Asterism" })).toBeAttached();
  await expect(cover(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Join the stars to open it.")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(16);
  // With no star joined the dock holds nothing of the book, and nothing draws a figure.
  await expect(page.getByRole("button", { name: /draw|take back|open|start a new/i })).toHaveCount(0);
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sideways).toBe(0);

  // 62% of the window's height, on a tablet 60%; on a phone 72% of its width.
  const window_ = page.viewportSize()!;
  const book = await box(cover(page));
  if (info.project.name === "phone") expect(book.width).toBeCloseTo(window_.width * 0.72, -1);
  else expect(book.height).toBeCloseTo(window_.height * (info.project.name === "tablet" ? 0.6 : 0.62), -1);
  // In the exact middle of the window, both ways, with what to do between it and the dock.
  expect(Math.abs(book.x + book.width / 2 - window_.width / 2)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(book.y + book.height / 2 - window_.height / 2)).toBeLessThanOrEqual(0.5);
  const line = await box(page.getByText("Join the stars to open it."));
  expect(line.y).toBeGreaterThanOrEqual(book.y + book.height);
  const dock = await box(page.getByRole("toolbar", { name: "Tools" }));
  expect(line.y + line.height).toBeLessThanOrEqual(dock.y);
});

// The views in place of the page are fetched when one is shown, and the closed book pays
// nothing for them (PRD NFR-11).
test("the closed book loads nothing of the views that stand in its place", async ({ page, request }, info) => {
  test.skip(info.project.name !== "laptop", "the same files at every size");
  const html = await (await request.get("/")).text();
  const named = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
  expect(named.length).toBeGreaterThan(0);
  const loaded = new Set<string>(named);
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") loaded.add(new URL(response.url()).pathname);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  for (const url of loaded) {
    const text = await (await request.get(url)).text();
    // What only the views' own code sets on the page (away-view.tsx).
    expect(text, url).not.toMatch(/"data-view":"away"/);
  }
});

test("the contact link leads to the main application and can be tapped", async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  const link = page.getByRole("link", { name: "Report a problem" });
  await expect(link).toHaveAttribute("href", "https://piloo.site/#contacts");
  await expect(link).toBeInViewport({ ratio: 1 });
  expect((await box(link)).height).toBeGreaterThanOrEqual(44);
});

test("stays whole with text at twice the size on the narrowest phone", async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const name = await box(page.locator(".sky-name"));
  const stays = async (below: Locator) => {
    // A press may have scrolled to what it pressed.
    await page.evaluate(() => scrollTo(0, 0));
    const book = await box(cover(page));
    expect(book.x).toBeGreaterThanOrEqual(0);
    expect(book.x + book.width).toBeLessThanOrEqual(320);
    expect(book.y).toBeGreaterThanOrEqual(name.y + name.height);
    const under = await box(below);
    expect(under.y).toBeGreaterThanOrEqual(book.y + book.height);
    expect(under.x).toBeGreaterThanOrEqual(0);
    expect(under.x + under.width).toBeLessThanOrEqual(320);
  };
  await stays(page.getByText("Join the stars to open it."));
  await joinStars(page);
  await stays(openButton(page));
});

test("every control of theme mode is at least 44 by 44 px", async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await showThemes(page);
  const controls = page.getByRole("group", { name: "Theme mode" }).locator("label");
  await expect(controls).toHaveCount(3);
  for (const control of await controls.all()) {
    const { width, height } = await box(control);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }
});

// Every size the dock must share a window with (DESIGN.md, Layout): phones upright and lying,
// tablets both ways, and laptops, also with the bars of a browser.
const SIZES = [
  [320, 568],
  [360, 640],
  [360, 800],
  [390, 844],
  [430, 932],
  [667, 375],
  [844, 390],
  [932, 430],
  // A foldable, unfolded.
  [673, 841],
  [768, 1024],
  [1024, 768],
  [820, 1180],
  [1180, 820],
  [1280, 640],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [3440, 1440],
] as const;

test("the closed book stands at one place in the exact middle: unopened, in gold, and titled", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop", "the sizes are set here");
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
  // Laid out as with a moving sky: the dock's fullest, with "Sky" among its pieces.
  const withSky = () => page.evaluate(() => document.documentElement.removeAttribute("data-sky"));
  await withSky();
  const stands = async () => {
    const places: number[][] = [];
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await dockAtRest(page);
      await expect(page.locator(".dock"), `${width}x${height}`).not.toHaveAttribute("data-flows");
      // The room the book leaves the dock is told by a resize observer, at the next frame: on a
      // slow runner it may still be that of the window before.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const kept = document.documentElement.style.getPropertyValue("--dock-tall");
            return !kept || kept === `${document.querySelector<HTMLElement>(".dock")!.offsetHeight}px`;
          }),
        )
        .toBe(true);
      const book = await box(cover(page));
      expect(Math.abs(book.x + book.width / 2 - width / 2), `${width}x${height} across`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(book.y + book.height / 2 - height / 2), `${width}x${height} down`).toBeLessThanOrEqual(0.5);
      places.push([book.x, book.y, book.width, book.height]);
    }
    return places;
  };
  const unopened = await stands();
  await writeTitle(page, "Tides");
  await expect(openPiece(page)).toBeVisible();
  await withSky();
  expect(await stands()).toEqual(unopened);
});

test("keeps its one line in the middle of the room between the book and the dock", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop", "the sizes are set here");
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
  const words = page.getByText("Join the stars to open it.");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await dockAtRest(page);
    const book = await box(cover(page));
    const line = await box(words);
    const dock = await box(page.getByRole("toolbar", { name: "Tools" }));
    const above = line.y - (book.y + book.height + book.width * TAIL);
    const below = dock.y - (line.y + line.height);
    const at = `${width}x${height}: ${above.toFixed(1)} above, ${below.toFixed(1)} below`;
    expect(Math.min(above, below), at).toBeGreaterThanOrEqual(19.5);
    expect(Math.abs(above - below), at).toBeLessThanOrEqual(1);
    // As large as the room allows: at the least 28 px, on a phone, upright or lying, 24.
    const size = await words.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(size, at).toBeGreaterThanOrEqual(width < 768 || height < 500 ? 24 : 28);
  }
});

test("nothing lies over anything at any size, unopened or with its stars joined", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop", "the sizes are set here");
  // Five rounds of every size: some 28 s on CI's machine, too near the usual 30.
  test.setTimeout(90_000);
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "none");
  const clear = async () => {
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await dockAtRest(page);
      const found = await page.evaluate(() => {
        const seen = [...document.querySelectorAll(".sky-name, .closed-book, .joining-line, .dock .piece, .dock .key")]
          .filter((element) => element.checkVisibility({ visibilityProperty: true }))
          .map((element) => {
            const box = element.getBoundingClientRect();
            return { is: element.getAttribute("aria-label") || element.textContent || element.getAttribute("class"), box };
          });
        const over: string[] = [];
        seen.forEach((one, at) => {
          const { left, right, top, bottom } = one.box;
          if (left < 0 || right > innerWidth || top < 0 || bottom > innerHeight) over.push(`${one.is} out of sight`);
          for (const other of seen.slice(at + 1)) {
            const x = Math.min(right, other.box.right) - Math.max(left, other.box.left);
            const y = Math.min(bottom, other.box.bottom) - Math.max(top, other.box.top);
            if (x > 0.5 && y > 0.5) over.push(`${one.is} over ${other.is}`);
          }
        });
        return over;
      });
      expect(found, `${width}x${height}`).toEqual([]);
    }
  };
  await clear();
  // By hand: three joined, and one taken back, where the dock still offers to open.
  for (const number of [1, 5, 8]) await star(page, number).dispatchEvent("click");
  await clear();
  await page.getByRole("button", { name: "Take back" }).click();
  await clear();
  await joinStars(page);
  await clear();
  // With the sky's piece in it, as where graphics run, a name in the dock is one line at every
  // one of these sizes, and the dock lies over neither the book nor what stands in sight.
  await page.evaluate(() => document.documentElement.removeAttribute("data-sky"));
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await dockAtRest(page);
    const under = await box(cover(page));
    const plate = await box(page.getByRole("toolbar", { name: "Tools" }));
    expect(under.y + under.height, `${width}x${height}`).toBeLessThanOrEqual(plate.y);
    const tall = await page.evaluate(() =>
      [...document.querySelectorAll(".dock .piece-name")]
        .filter((name) => name.checkVisibility() && name.getBoundingClientRect().height > 24)
        .map((name) => name.textContent),
    );
    expect(tall, `${width}x${height}`).toEqual([]);
  }
});

test("nothing of the 3D engine is in the first load", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  // The first load is what was asked for before the page had loaded.
  let early = 0;
  let loaded = false;
  page.on("load", () => (loaded = true));
  page.on("response", (response) => {
    if (response.request().resourceType() !== "script") return;
    // One that is still arriving as the test ends counts for nothing.
    scripts.push(response.text().catch(() => ""));
    if (!loaded) early = scripts.length;
  });
  await page.goto("/");
  // And it is what is fetched once the page is idle, so that the word is a fair witness.
  await expect
    .poll(async () => (await Promise.all(scripts)).join("").includes("isWebGPUBackend"), { timeout: 30_000 })
    .toBe(true);
  expect(early).toBeGreaterThan(0);
  expect((await Promise.all(scripts.slice(0, early))).join("")).not.toContain("isWebGPUBackend");
});

for (const [mode, name] of [["dark", "night"], ["light", "day"]]) {
  // The picture is the largest thing of the first paint: it is asked for ahead of the rest.
  test(`asks for the one picture of the closed book it shows, and first: by ${name}`, async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/cover/")) asked.push(pathname);
    });
    await page.addInitScript((chosen) => localStorage.setItem("asterism.themeMode", chosen), mode);
    await page.goto("/");
    const ahead = page.locator('link[rel="preload"][as="image"][fetchpriority="high"]');
    await expect(ahead).toHaveAttribute("href", new RegExp(`^/cover/${name}-\\d+\\.avif$`));
    expect(asked).toEqual([await ahead.getAttribute("href")]);
  });
}

test("the icons, the manifest, and the link preview the page names are served", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const named = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
  expect(named).toHaveLength(4);
  const preview = await page.locator('meta[property="og:image"]').getAttribute("content");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  const addresses = [
    ...named,
    new URL(preview!).pathname,
    ...manifest.icons.map((icon: { src: string }) => icon.src),
  ];
  for (const address of addresses) {
    const response = await request.get(address);
    expect(response.status(), address).toBe(200);
    expect(response.headers()["content-type"], address).not.toContain("text/html");
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the closed book and the way to us", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Asterism" })).toBeAttached();
    await expect(cover(page)).toBeVisible();
    // Nothing that nothing would answer: no star to press, and no offer to draw.
    await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Report a problem" })).toBeVisible();
    // A control nothing would answer is not shown.
    await expect(page.getByRole("group", { name: "Theme mode" })).toHaveCount(0);
  });
});

// Each sheet the first paint waits for costs a slow line one more round trip. Styles of the
// open book go with its code, so that the two sheets of the first load stay one.
test("the first paint waits for one style sheet", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html.match(/<link rel="stylesheet"/g)).toHaveLength(1);
});
