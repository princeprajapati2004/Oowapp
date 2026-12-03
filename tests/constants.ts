// Shared between vitest.integration.config.mts (injects these into the test
// worker's env), global-setup.ts (spawns the real Next.js server with the
// same env so its JWT verification/DB connection line up with what test
// files sign/query), and the test files themselves.
import { config } from "dotenv";

// Load .env so DATABASE_URL is available when this module is imported by the
// vitest config (before vitest has injected any env vars).
config();

export const TEST_PORT = 3200;
export const TEST_BASE_URL = `http://localhost:${TEST_PORT}`;

// Use the DATABASE_URL from .env so integration tests run against the same
// database the app currently targets.  Falls back to a local test DB if the
// env var is not set (e.g. in CI where the URL is supplied another way).
export const TEST_DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://test:test@localhost:5433/oowapp_test";

export const TEST_JWT_SECRET = "integration-test-jwt-secret-do-not-use-in-prod";
export const TEST_CUSTOMER_JWT_SECRET = "integration-test-customer-jwt-secret";
export const TEST_STAFF_JWT_SECRET = "integration-test-staff-jwt-secret";
export const TEST_SA_JWT_SECRET = "integration-test-sa-jwt-secret";
