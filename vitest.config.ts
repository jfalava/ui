import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Some tests spawn `bun -e` to exercise signals and the real stderr.
    testTimeout: 15_000,
  },
});
