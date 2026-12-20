import { defineConfig, devices } from "@playwright/test";

// Not 3000: another project may use it.
const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  // The server keeps history and idempotency keys in memory: one worker, one test at a time.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The production build, as in lesson 33: dev mode renders every page on every request.
    command: `yarn build && yarn start --port ${port}`,
    url: `${baseURL}/api/health`,
    // A server left over from an earlier run could be an old build. Fail loudly instead.
    reuseExistingServer: false,
    timeout: 240_000,
    env: { AGENT_PROVIDER: "mock", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
