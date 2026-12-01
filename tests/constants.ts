// Shared between vitest.integration.config.mts (injects these into the test
// worker's env), global-setup.ts (spawns the real Next.js server with the
// same env so its JWT verification/DB connection line up with what test
// files sign/query), and the test files themselves.
export const TEST_PORT = 3100;
export const TEST_BASE_URL = `http://localhost:${TEST_PORT}`;
export const TEST_DATABASE_URL = "postgresql://test:test@localhost:5433/oowapp_test";
export const TEST_JWT_SECRET = "integration-test-jwt-secret-do-not-use-in-prod";
export const TEST_CUSTOMER_JWT_SECRET = "integration-test-customer-jwt-secret";
export const TEST_STAFF_JWT_SECRET = "integration-test-staff-jwt-secret";
export const TEST_SA_JWT_SECRET = "integration-test-sa-jwt-secret";
