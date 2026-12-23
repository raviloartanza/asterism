import { expect, test, type Locator } from "@playwright/test";

test("the first paint says what this is and what to do", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Foldlore | Digital Scrapbook");
  await expect(page.getByRole("heading", { level: 1, name: "Foldlore" })).toBeVisible();
  await expect(page.getByText("Scroll to unfold.")).toBeInViewport();
  await expect(page.locator(".folded-paper image.day-only")).toBeVisible();
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sideways).toBe(0);
});

test("the contact link leads to the main application and can be tapped", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Report a problem" });
  await expect(link).toHaveAttribute("href", "https://piloo.site/#contacts");
  await expect(link).toBeInViewport({ ratio: 1 });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("stays whole with text at twice the size on the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const box = async (locator: Locator) => (await locator.boundingBox())!;
  const name = await box(page.getByRole("heading", { level: 1 }));
  const paper = await box(page.locator(".folded-paper"));
  const control = await box(page.getByRole("group", { name: "Theme mode" }));

  expect(name.x).toBeGreaterThanOrEqual(0);
  expect(name.x + name.width).toBeLessThanOrEqual(320);
  expect(paper.height).toBeGreaterThanOrEqual(150);
  expect(paper.y).toBeGreaterThanOrEqual(control.y + control.height);
});

test("every control of theme mode is at least 44 by 44 px", async ({ page }) => {
  await page.goto("/");
  const controls = page.getByRole("group", { name: "Theme mode" }).locator("label");
  await expect(controls).toHaveCount(3);
  for (const control of await controls.all()) {
    const box = (await control.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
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

  test("shows the folded paper, the name, the line, and the contact link", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Foldlore" })).toBeVisible();
    await expect(page.getByText("Scroll to unfold.")).toBeVisible();
    await expect(page.locator(".folded-paper image.day-only")).toBeVisible();
    await expect(page.getByRole("link", { name: "Report a problem" })).toBeVisible();
    // A control nothing would answer is not shown.
    await expect(page.getByRole("group", { name: "Theme mode" })).toHaveCount(0);
  });
});
