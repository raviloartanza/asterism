import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The standalone build is what the host runs.
  output: "standalone",
  // Agent files and upgrade reminders are not the application's (workspace STACK.md).
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // Three.js ships ES modules that the bundler reads from source (workspace TOOLKIT.md).
  transpilePackages: ["three"],
  turbopack: {
    // The chart is in the server's HTML; the browser's scripts do without it (src/sky/drawing.ts).
    resolveAlias: { "@/sky/drawing": { browser: "./src/sky/drawing.browser.ts" } },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The rest of the headers need a nonce for each response and are set in src/proxy.ts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }],
      },
    ];
  },
};

export default nextConfig;
