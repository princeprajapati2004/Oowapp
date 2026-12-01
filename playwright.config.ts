import { defineConfig, devices } from "@playwright/test";
import {
  TEST_PORT,
  TEST_BASE_URL,
  TEST_DATABASE_URL,
  TEST_JWT_SECRET,
  TEST_CUSTOMER_JWT_SECRET,
  TEST_STAFF_JWT_SECRET,
  TEST_SA_JWT_SECRET,
} from "./tests/constants";

// Set before defineConfig runs so both the webServer child process (below)
// and this process's own fixture helpers (tests/fixtures.ts, which import
// @/lib/database/db directly) agree on the same test database/secrets —
// same reasoning as vitest.integration.config.mts.
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.CUSTOMER_JWT_SECRET = TEST_CUSTOMER_JWT_SECRET;
process.env.STAFF_JWT_SECRET = TEST_STAFF_JWT_SECRET;
process.env.SA_JWT_SECRET = TEST_SA_JWT_SECRET;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: TEST_BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // A production build/start, not `next dev` — see
    // Docs/TESTING.md's "Why a full production build" note: Turbopack's dev
    // mode lazily compiles each route and was observed to transiently 404 a
    // route hit right after startup.
    command: `npm run build && npx next start -p ${TEST_PORT}`,
    url: TEST_BASE_URL,
    reuseExistingServer: !process.env.CI,
    // The production build alone took ~3m24s once the /api/v1/* mirror
    // routes (161 extra routes) were added — generously over the
    // previous 180s budget.
    timeout: 300_000,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: TEST_JWT_SECRET,
      CUSTOMER_JWT_SECRET: TEST_CUSTOMER_JWT_SECRET,
      STAFF_JWT_SECRET: TEST_STAFF_JWT_SECRET,
      SA_JWT_SECRET: TEST_SA_JWT_SECRET,
      SMTP_HOST: "",
      NO_REPLY_EMAIL: "",
      NO_REPLY_EMAIL_PASSWORD: "",
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "",
    },
  },
});
