import { defineConfig } from "vitest/config";
import path from "path";

const __dirname = import.meta.dirname;

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    // Several modules under test transitively import src/lib/database/db.ts
    // (e.g. api-utils.ts, for its error classes) which throws at import time
    // if DATABASE_URL is unset — even though these unit tests never issue a
    // real query. Integration tests override this with a real test DB URL.
    env: {
      DATABASE_URL: "postgresql://test:test@localhost:5432/oowapp_test",
    },
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/lib/**"],
      exclude: ["node_modules/", "tests/", "**/*.test.ts", "**/*.spec.ts", "src/generated/"],
      // No blocking thresholds: this test suite covers the modules listed in
      // Docs/TESTING.md, not 100% of src/lib (several services need a live
      // DB and are exercised by the integration suite instead, not unit
      // tests). A hard global threshold here would fail CI for files nobody
      // claimed to unit-test.
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
