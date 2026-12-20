import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/website-taste-transfer",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    headless: true,
    channel: process.env.PW_CHANNEL || (process.platform === "darwin" ? "chrome" : undefined),
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  },
});
