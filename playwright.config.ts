import { defineConfig, devices } from "@playwright/test";
import { FAKE_OLLAMA_PORT, MOCK_APP_PORT, OLLAMA_APP_PORT } from "./e2e/ports";

const mockURL = `http://127.0.0.1:${MOCK_APP_PORT}`;
const ollamaURL = `http://127.0.0.1:${OLLAMA_APP_PORT}`;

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
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: /ollama\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: mockURL },
    },
    {
      name: "chromium-ollama",
      testMatch: /ollama\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: ollamaURL },
    },
  ],
  // The production build is made first, by `yarn e2e`. Both servers use it (ADR 0018). A server
  // left over from an earlier run could be an old build, so nothing is reused.
  webServer: [
    {
      name: "mock app",
      command: `yarn start --port ${MOCK_APP_PORT}`,
      url: `${mockURL}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { AGENT_PROVIDER: "mock", NEXT_TELEMETRY_DISABLED: "1" },
    },
    {
      name: "ollama app",
      command: `yarn start --port ${OLLAMA_APP_PORT}`,
      url: `${ollamaURL}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        AGENT_PROVIDER: "ollama",
        OLLAMA_URL: `http://127.0.0.1:${FAKE_OLLAMA_PORT}`,
        OLLAMA_MODEL: "fake-model",
        OLLAMA_REVIEWER: "1",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
