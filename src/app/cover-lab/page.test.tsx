import { afterEach, describe, expect, it, vi } from "vitest";
import Page from "./page";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("./lab", () => ({ CoverLab: () => null }));

afterEach(() => vi.unstubAllEnvs());

describe("the page the picture of the closed book is rendered on", () => {
  it("is not there unless the script that renders it asks", async () => {
    vi.stubEnv("ASTERISM_LAB", "");
    await expect(Page()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("is there for that script", async () => {
    vi.stubEnv("ASTERISM_LAB", "1");
    await expect(Page()).resolves.toBeTruthy();
  });
});
