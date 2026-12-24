/**
 * The bundler writes `typeof window` as "object" in all it builds for the browser, a worker
 * included, so a library's guard would reach for a window that is not there (Three.js does,
 * as soon as it is loaded). In the worker, its own global answers to that name.
 */
(globalThis as { window?: unknown }).window ??= globalThis;
export {};
