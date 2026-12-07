import { defineConfig } from "vitest/config";
import path from "path";
import {
  TEST_DATABASE_URL,
  TEST_JWT_SECRET,
  TEST_CUSTOMER_JWT_SECRET,
  TEST_STAFF_JWT_SECRET,
  TEST_SA_JWT_SECRET,
} from "./tests/constants";

const __dirname = import.meta.dirname;

// Separate from vitest.config.mts (unit tests) because integration tests
// need a real Next.js server + real Postgres running — see
// tests/integration/global-setup.ts — which unit tests must never pay the
// cost of starting.
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/integration/global-setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // Same fixed test-only secrets/DATABASE_URL as the spawned server
    // (global-setup.ts) — so a session signed in a test file validates
    // against the real server, and fixture helpers that import
    // @/lib/database/db hit the same test database the server uses.
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: TEST_JWT_SECRET,
      CUSTOMER_JWT_SECRET: TEST_CUSTOMER_JWT_SECRET,
      STAFF_JWT_SECRET: TEST_STAFF_JWT_SECRET,
      SA_JWT_SECRET: TEST_SA_JWT_SECRET,
    },
    // Keep vitest's own modules in the native Node.js module cache so that
    // `import { describe } from "vitest"` inside test files resolves to the
    // same singleton that the runner uses — without this, Vite's SSR module
    // runner may load a fresh vitest instance where the internal `runner`
    // variable is still undefined, causing every describe() call to throw
    // "Cannot read properties of undefined (reading 'config')".
    server: {
      deps: {
        external: ["vitest", /@vitest\//],
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
