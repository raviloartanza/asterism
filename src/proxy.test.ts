import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, proxy } from "./proxy";

function directives(policy: string): Record<string, string> {
  return Object.fromEntries(
    policy.split(";").map((part) => {
      const [name, ...sources] = part.trim().split(/\s+/);
      return [name, sources.join(" ")];
    }),
  );
}

describe("contentSecurityPolicy", () => {
  it("allows exactly what docs/SECURITY.md lists", () => {
    expect(directives(contentSecurityPolicy("abc"))).toEqual({
      "default-src": "'self'",
      "script-src": "'self' 'nonce-abc' https://static.cloudflareinsights.com",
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
  });

  it("adds eval to the scripts in development only, where React needs it", () => {
    expect(directives(contentSecurityPolicy("abc", true))["script-src"]).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy("abc")).not.toContain("unsafe-eval");
  });
});

describe("proxy", () => {
  const nonceOf = () => {
    const response = proxy(new NextRequest("https://asterism.piloo.site/"));
    return response.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];
  };

  it("gives every response a nonce of its own", () => {
    const nonces = new Set(Array.from({ length: 20 }, nonceOf));
    expect(nonces.size).toBe(20);
    for (const nonce of nonces) expect(nonce).toMatch(/^[A-Za-z0-9+/]{22,}={0,2}$/);
  });

  it("hands the same nonce to the page it renders", () => {
    const response = proxy(new NextRequest("https://asterism.piloo.site/"));
    const nonce = response.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];
    expect(response.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
  });
});
