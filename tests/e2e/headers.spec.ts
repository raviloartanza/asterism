// The headers of docs/SECURITY.md (Content Security Policy), on the built application.
import { expect, test, type Page } from "@playwright/test";
import { showThemes } from "./helpers";

const nonceIn = (policy: string) => policy.match(/'nonce-([^']+)'/)![1];

function directives(policy: string): Record<string, string> {
  return Object.fromEntries(
    policy.split(";").map((part) => {
      const [name, ...sources] = part.trim().split(/\s+/);
      return [name, sources.join(" ")];
    }),
  );
}

test("sends the policy, with a new nonce for each response", async ({ request }) => {
  const first = (await request.get("/")).headers();
  const second = (await request.get("/")).headers();
  const nonce = nonceIn(first["content-security-policy"]);

  expect(directives(first["content-security-policy"])).toEqual({
    "default-src": "'self'",
    "script-src": `'self' 'nonce-${nonce}' https://static.cloudflareinsights.com`,
    "style-src": "'self' 'unsafe-inline'",
    "img-src": "'self' blob: data:",
    "media-src": "'self' blob: data:",
    "font-src": "'self'",
    "connect-src": "'self'",
    "worker-src": "'self'",
    "form-action": "'none'",
    "frame-ancestors": "'none'",
    "object-src": "'none'",
    "base-uri": "'self'",
  });
  expect(nonceIn(second["content-security-policy"])).not.toBe(nonce);
  expect(first["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
  expect(first["x-powered-by"]).toBeUndefined();
  // `no-transform` would stop Cloudflare from adding its analytics (workspace STACK.md).
  expect(first["cache-control"]).not.toContain("no-transform");
});

test("puts the response's nonce on every script of the page", async ({ request }) => {
  const response = await request.get("/");
  const nonce = nonceIn(response.headers()["content-security-policy"]);
  const scripts = (await response.text()).match(/<script\b[^>]*>/g)!;
  expect(scripts.length).toBeGreaterThan(1);
  for (const script of scripts) expect(script).toContain(`nonce="${nonce}"`);
});

test("sends it for the files of public/ and for an unknown address too", async ({ request }) => {
  for (const address of ["/icon.svg", "/manifest.webmanifest", "/nothing-here"]) {
    const headers = (await request.get(address)).headers();
    expect(headers["content-security-policy"], address).toContain("default-src 'self'");
    expect(headers["permissions-policy"], address).toContain("camera=()");
  }
});

/** Collects what the policy refuses, from the first byte of the page. */
async function violations(page: Page): Promise<string[]> {
  const found: string[] = [];
  await page.exposeFunction("violation", (what: string) => found.push(what));
  await page.addInitScript(() => {
    addEventListener("securitypolicyviolation", (event) => {
      // @ts-expect-error: the function exposed by the test.
      window.violation(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return found;
}

for (const mode of ["light", "dark"]) {
  test(`refuses nothing of the application's own, in ${mode}`, async ({ page }) => {
    // Longer than the wait for the 3D book below, which is built in software here and in CI.
    test.setTimeout(90_000);
    const found = await violations(page);
    await page.addInitScript((chosen) => localStorage.setItem("asterism.themeMode", chosen), mode);
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    // The 3D book, with the worker that draws its grain, is part of what must pass.
    await expect(page.locator(".closed-book")).toHaveAttribute("data-scene", "blind", { timeout: 60_000 });
    // The application's scripts answer: the three theme modes come only from them.
    await showThemes(page);
    await expect(page.getByRole("group", { name: "Theme mode" })).toBeVisible();
    expect(found).toEqual([]);
  });
}

test("does stop a script that has no nonce", async ({ page }) => {
  const found = await violations(page);
  await page.goto("/");
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.injected = true";
    document.body.append(script);
    return "injected" in window;
  });
  expect(ran).toBe(false);
  await expect.poll(() => found.some((what) => what.startsWith("script-src"))).toBe(true);
});
