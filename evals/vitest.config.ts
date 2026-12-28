import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["suites/**/*.test.ts"],
    setupFiles: ["suites/setup.ts"],
    testTimeout: 30_000,
  },
});
