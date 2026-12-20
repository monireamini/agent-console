import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

/** @type {import("jest").Config} */
const config = {
  coverageProvider: "v8",
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // Playwright tests are also named *.spec.ts. Jest must not run them.
  testPathIgnorePatterns: ["<rootDir>/e2e/"],
};

export default createJestConfig(config);
