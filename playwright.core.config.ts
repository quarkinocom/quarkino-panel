import { defineConfig, devices } from "@playwright/test";

/**
 * The journeys that write: they run against a core of their own, started for the run and
 * thrown away after it (`.github/workflows/journeys.yml`), never against anybody's data.
 */
const PORT = Number(process.env.E2E_PORT ?? 4311);

export default defineConfig({
  testDir: "e2e-core",
  retries: 0,
  // One after another: each goes on from the shop the last one left.
  workers: 1,
  fullyParallel: false,
  timeout: 240_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    locale: "en",
    actionTimeout: 20_000,
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [
    { name: "sign-in", testMatch: /sign-in\.setup\.ts/ },
    {
      name: "journeys",
      testMatch: /\.journey\.ts/,
      dependencies: ["sign-in"],
      use: { storageState: "e2e-core/.auth/owner.json" },
    },
  ],
});
