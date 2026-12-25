// What whoever arrives sees (PRD FR-01): the closed book, at once.
import { expect, test, type Locator } from "@playwright/test";
import { openButton, showControls, titleField } from "./helpers";

const box = async (locator: Locator) => (await locator.boundingBox())!;

test("the first paint shows the closed book, and says what this is", async ({ page }, info) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Asterism | Digital Scrapbook");
  await expect(page.getByRole("heading", { level: 1, name: "Asterism" })).toBeAttached();
  await expect(openButton(page)).toBeInViewport({ ratio: 1 });
  await expect(titleField(page)).toBeInViewport({ ratio: 1 });
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sideways).toBe(0);

  // 68% of the window's height; on a phone 82% of its width, in the upper two thirds.
  const window_ = page.viewportSize()!;
  const book = await box(openButton(page));
  if (info.project.name === "phone") {
    expect(book.width).toBeCloseTo(window_.width * 0.82, -1);
    expect(book.y + book.height).toBeLessThanOrEqual((window_.height * 2) / 3 + 1);
  } else expect(book.height).toBeCloseTo(window_.height * 0.68, -1);
  // In the middle, with its title below it.
  expect(book.x + book.width / 2).toBeCloseTo(window_.width / 2, -1);
  expect((await box(titleField(page))).y).toBeGreaterThanOrEqual(book.y + book.height);
});

test("the contact link leads to the main application and can be tapped", async ({ page }) => {
  await page.goto("/");
  await showControls(page);
  const link = page.getByRole("link", { name: "Report a problem" });
  await expect(link).toHaveAttribute("href", "https://piloo.site/#contacts");
  await expect(link).toBeInViewport({ ratio: 1 });
  expect((await box(link)).height).toBeGreaterThanOrEqual(44);
});

test("stays whole with text at twice the size on the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const book = await box(openButton(page));
  const title = await box(titleField(page));
  const more = await box(page.getByRole("button", { name: "More" }));

  expect(book.x).toBeGreaterThanOrEqual(0);
  expect(book.x + book.width).toBeLessThanOrEqual(320);
  expect(book.y).toBeGreaterThanOrEqual(more.y + more.height);
  expect(title.y).toBeGreaterThanOrEqual(book.y + book.height);
});

test("every control of theme mode is at least 44 by 44 px", async ({ page }) => {
  await page.goto("/");
  await showControls(page);
  const controls = page.getByRole("group", { name: "Theme mode" }).locator("label");
  await expect(controls).toHaveCount(3);
  for (const control of await controls.all()) {
    const { width, height } = await box(control);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }
});

test("nothing of the 3D engine is in the first load", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response.text());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const first = (await Promise.all(scripts)).join("");
  expect(first).not.toContain("isWebGPUBackend");
  // And it is what the open book fetches, so that the word is a fair witness.
  await openButton(page).click();
  await expect
    .poll(async () => (await Promise.all(scripts)).join("").includes("isWebGPUBackend"), { timeout: 30_000 })
    .toBe(true);
});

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
    await expect(openButton(page)).toBeVisible();
    await showControls(page);
    await expect(page.getByRole("link", { name: "Report a problem" })).toBeVisible();
    // A control nothing would answer is not shown.
    await expect(page.getByRole("group", { name: "Theme mode" })).toHaveCount(0);
  });
});
