import { NextResponse, type NextRequest } from "next/server";

/** The policy of docs/SECURITY.md (Content Security Policy) for one response. */
export function contentSecurityPolicy(nonce: string, development = false): string {
  // React rebuilds server error stacks with eval while developing; a build never does.
  const devEval = development ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://static.cloudflareinsights.com${devEval}`,
    // Items on a page are placed with inline styles.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");

  // Next.js reads the nonce from the request's policy and puts it on its own scripts.
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

// Built files are never documents, so they need no nonce. Everything else gets one,
// prefetches included, so that no page can be asked for without the policy.
export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
