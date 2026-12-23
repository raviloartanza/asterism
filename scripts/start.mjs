// Serves the built application the way the host does: the standalone server beside its
// static files and public/. Playwright and Lighthouse run against this.
import { cpSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const path = (relative) => fileURLToPath(new URL(relative, root));

cpSync(path("public"), path(".next/standalone/public"), { recursive: true });
cpSync(path(".next/static"), path(".next/standalone/.next/static"), { recursive: true });

process.env.HOSTNAME ??= "127.0.0.1";
process.env.PORT ??= "3000";
await import(new URL(".next/standalone/server.js", root).href);
